import QRCode from 'qrcode';
import { CardLayoutConfig, DEFAULT_CARD_LAYOUT } from '@/config/cardLayout';
import {
  formatGraduationSemester,
  formatQrPayload,
  isGraduateByYear,
  Participant,
} from '@/types/participant';

export interface GenerateIdCardOptions {
  layout?: CardLayoutConfig;
  showDebugGuides?: boolean;
}

/**
 * 安全加载图片：
 * 针对远程图片（如 Supabase Storage）与本地静态资源优先通过 fetch -> Blob URL 加载，
 * 并同时设置 crossOrigin = 'anonymous'，彻底杜绝 Tainted Canvas 报错与旧图缓存问题。
 */
async function loadSafeImage(src: string): Promise<HTMLImageElement> {
  let objectUrlToRevoke: string | null = null;
  let targetSrc = src;

  const isRemote = /^https?:\/\//i.test(src);
  const isLocalAsset = src.startsWith('/');
  if (isRemote || isLocalAsset) {
    try {
      const response = await fetch(src, {
        mode: isRemote ? 'cors' : 'same-origin',
        cache: 'no-store',
      });
      if (response.ok) {
        const blob = await response.blob();
        objectUrlToRevoke = URL.createObjectURL(blob);
        targetSrc = objectUrlToRevoke;
      }
    } catch {
      // 若 fetch 被拦截则回退到 crossOrigin='anonymous' 直接加载
    }
  }

  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
      resolve(img);
    };
    img.onerror = (err) => {
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
      reject(err);
    };
    img.src = targetSrc;
  });
}

/**
 * 圆角矩形路径辅助函数
 */
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * 在指定区域以 object-fit: cover 居中裁切绘制图片（不变形）
 */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return;

  const srcRatio = srcW / srcH;
  const dstRatio = dw / dh;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * 当底图加载异常时的兜底绘本风底图（1296 × 816）
 */
function drawFallbackTemplate(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isGraduate: boolean
) {
  ctx.fillStyle = '#FAF3E7';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#B8CE88';
  ctx.fillRect(0, H * 0.78, W, H * 0.22);

  ctx.fillStyle = '#3D2B1F';
  ctx.font = `bold ${Math.round(H * 0.065)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText(
    isGraduate ? '【主的小羊】毕业生身份证' : '【主的小羊】身份证',
    W * 0.21,
    H * 0.09
  );

  ctx.font = `bold ${Math.round(H * 0.06)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.fillText('《咩有散场，爱不打烊》', W * 0.13, H * 0.22);

  // 右侧照片框
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#3D2B1F';
  ctx.lineWidth = 2;
  traceRoundedRect(ctx, W * 0.707, H * 0.309, W * 0.22, H * 0.325, W * 0.012);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([8, 6]);
  traceRoundedRect(ctx, W * 0.715, H * 0.321, W * 0.204, H * 0.302, W * 0.008);
  ctx.stroke();
  ctx.restore();
}

/**
 * 自适应字号单行绘制：超长时自动缩小字号，避免溢出右侧照片框
 */
function drawAutoFitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  initialFontPx: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  const fontFamily =
    '"Hiragino Sans GB", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
  let fontPx = initialFontPx;
  const minFontPx = Math.max(12, Math.round(initialFontPx * 0.55));

  ctx.font = `700 ${fontPx}px ${fontFamily}`;
  while (ctx.measureText(text).width > maxWidth && fontPx > minFontPx) {
    fontPx -= 1;
    ctx.font = `700 ${fontPx}px ${fontFamily}`;
  }

  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * 合成高清 PNG 身份证并返回 Data URL
 */
export async function generateIdCardDataUrl(
  participant: Participant,
  options: GenerateIdCardOptions = {}
): Promise<string> {
  const layout = options.layout ?? DEFAULT_CARD_LAYOUT;
  const showDebugGuides = options.showDebugGuides ?? false;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('当前浏览器不支持 HTML5 Canvas');
  }

  // 1. 根据毕业年份判断身份（2027 SEM 1 为毕业生版本，其余为普通参与者版本）并加载对应底图
  const isGraduate = isGraduateByYear(participant.graduation_year);
  const selectedTemplatePath = isGraduate
    ? layout.graduateTemplatePath
    : layout.participantTemplatePath;

  let templateImg: HTMLImageElement | null = null;
  try {
    templateImg = await loadSafeImage(selectedTemplatePath);
  } catch {
    templateImg = null;
  }

  const W = templateImg?.naturalWidth || 1296;
  const H = templateImg?.naturalHeight || 816;
  canvas.width = W;
  canvas.height = H;

  if (templateImg) {
    ctx.drawImage(templateImg, 0, 0, W, H);
  } else {
    drawFallbackTemplate(ctx, W, H, isGraduate);
  }

  // 2. 用同款奶油色圆角矩形覆盖底图原有 5 行文字区（姓名/毕业年份/小组/签发人/有效期）
  const coverX = layout.textCover.x * W;
  const coverY = layout.textCover.y * H;
  const coverW = layout.textCover.w * W;
  const coverH = layout.textCover.h * H;
  const coverR = layout.textCover.borderRadius * W;

  ctx.save();
  traceRoundedRect(ctx, coverX, coverY, coverW, coverH, coverR);
  ctx.fillStyle = layout.textCover.bgColor;
  ctx.fill();
  ctx.restore();

  // 3. 按紧凑的新行距重新绘制左侧 5 行清晰深棕色文字，给左下角大二维码腾出充裕空间
  const infoX = layout.infoBlock.x * W;
  const infoMaxW = layout.infoBlock.maxWidth * W;
  const fieldFontPx = Math.round(layout.infoBlock.fontSize * H);
  const staticFontPx = Math.round(layout.infoBlock.staticFontSize * H);
  const gapPx = layout.infoBlock.lineGap * H;
  const sectionGapPx = layout.infoBlock.sectionGap * H;

  const trimmedEn = (participant.name_en || '').trim();
  const displayName = trimmedEn
    ? `${participant.name_cn} (${trimmedEn})`
    : participant.name_cn;
  const gradSemester = formatGraduationSemester(participant.graduation_year);

  const y1 = layout.infoBlock.startY * H;
  const y2 = y1 + gapPx;
  const y3 = y2 + gapPx;
  const y4 = y3 + gapPx + sectionGapPx;
  const y5 = y4 + gapPx;

  drawAutoFitText(
    ctx,
    `姓名 (Name) : ${displayName}`,
    infoX,
    y1,
    infoMaxW,
    fieldFontPx,
    layout.infoBlock.color
  );
  drawAutoFitText(
    ctx,
    `毕业年份 (Graduate Year) : ${gradSemester}`,
    infoX,
    y2,
    infoMaxW,
    fieldFontPx,
    layout.infoBlock.color
  );
  drawAutoFitText(
    ctx,
    `小组 (Cell Group) : ${participant.cell_group}`,
    infoX,
    y3,
    infoMaxW,
    fieldFontPx,
    layout.infoBlock.color
  );
  drawAutoFitText(
    ctx,
    '签发人 (Issuer) : 好牧人 耶稣 (The Good Shepherd Jesus)',
    infoX,
    y4,
    infoMaxW,
    staticFontPx,
    layout.infoBlock.color
  );
  drawAutoFitText(
    ctx,
    '有效期 (Validity) : 一生一世，直到永远 (Forever & ever)',
    infoX,
    y5,
    infoMaxW,
    staticFontPx,
    layout.infoBlock.color
  );

  // 4. 个人照片：先填充纯白底遮住底图虚线框内“小羊美照 (贴照片处) PHOTO HERE”，再圆角 cover 裁切绘制照片
  const photoX = layout.photo.x * W;
  const photoY = layout.photo.y * H;
  const photoW = layout.photo.w * W;
  const photoH = layout.photo.h * H;
  const photoR = layout.photo.borderRadius * W;

  ctx.save();
  traceRoundedRect(ctx, photoX, photoY, photoW, photoH, photoR);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();

  if (participant.photo_url) {
    try {
      const avatarImg = await loadSafeImage(participant.photo_url);
      drawImageCover(ctx, avatarImg, photoX, photoY, photoW, photoH);
    } catch {
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(photoX, photoY, photoW, photoH);
    }
  } else {
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(photoX, photoY, photoW, photoH);
  }
  ctx.restore();

  // 5. 左下角放大后的高对比度低密度二维码：
  //    - 编码内容缩短为 `S:${id.slice(0, 8)}`（10 字符），纠错等级 'M' -> 21×21 稀疏粗点
  //    - 尺寸占卡片总宽 18.4%（约 238px），纯白圆角背景 + margin: 2 白色静区防草地干扰
  const qrPayload = formatQrPayload(participant.id);
  const qrBoxX = layout.qrCode.x * W;
  const qrBoxY = layout.qrCode.y * H;
  const qrBoxSize = layout.qrCode.size * W;
  const qrPadding = layout.qrCode.padding * W;
  const qrRadius = layout.qrCode.borderRadius * W;

  const innerQrSize = Math.max(48, qrBoxSize - qrPadding * 2);

  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: Math.max(320, Math.round(innerQrSize * 2)),
    color: {
      dark: '#1F140C',
      light: '#FFFFFF',
    },
  });
  const qrImg = await loadSafeImage(qrDataUrl);

  // 纯白圆角背景框（带柔和投影与浅棕细描边，干净覆盖原底图小虚线框）
  ctx.save();
  ctx.shadowColor = 'rgba(59, 40, 24, 0.14)';
  ctx.shadowBlur = W * 0.008;
  ctx.shadowOffsetY = H * 0.003;
  traceRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, qrRadius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, qrRadius);
  ctx.strokeStyle = 'rgba(74, 55, 40, 0.22)';
  ctx.lineWidth = Math.max(1.5, W * 0.0016);
  ctx.stroke();
  ctx.restore();

  ctx.drawImage(
    qrImg,
    qrBoxX + qrPadding,
    qrBoxY + qrPadding,
    innerQrSize,
    innerQrSize
  );

  // 6. 调试辅助参考线（仅在 ?debug=true 面板勾选参考线时显示）
  if (showDebugGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.lineWidth = Math.max(2, W * 0.0018);
    ctx.setLineDash([6, 4]);

    // 奶油覆盖区
    ctx.strokeRect(coverX, coverY, coverW, coverH);
    // 照片框
    ctx.strokeRect(photoX, photoY, photoW, photoH);
    // 二维码框
    ctx.strokeRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}
