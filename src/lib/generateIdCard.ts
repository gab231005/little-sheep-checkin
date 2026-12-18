import QRCode from 'qrcode';
import { CardLayoutConfig, DEFAULT_CARD_LAYOUT } from '@/config/cardLayout';
import {
  formatGraduationSemester,
  formatQrPayload,
  isParticipantGraduate,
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

  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold ${Math.round(H * 0.038)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.fillText('姓名 (Name) :', W * 0.106, H * 0.355);
  ctx.fillText('毕业年份 (Graduate Year) :', W * 0.106, H * 0.435);
  ctx.fillText('小组 (Cell Group) :', W * 0.106, H * 0.515);
  ctx.fillText(
    '签发人 (Issuer) : 好牧人 耶稣 (The Good Shepherd Jesus)',
    W * 0.106,
    H * 0.653
  );
  ctx.fillText(
    '有效期 (Validity) : 一生一世，直到永远 (Forever & ever)',
    W * 0.106,
    H * 0.728
  );
}

/**
 * 自适应字号单行绘制：超长时自动缩小字号，避免侵入右侧照片框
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
  const minFontPx = Math.max(12, Math.round(initialFontPx * 0.52));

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

  // 1. 根据用户类型分流加载底图：
  //    - 毕业生 -> `/id-card-graduate.png`
  //    - 普通人/非毕业生 -> `/id-card-regular.png`
  const isGraduate = isParticipantGraduate(participant);
  const bgImage = isGraduate
    ? layout.graduateTemplatePath
    : layout.regularTemplatePath;

  let templateImg: HTMLImageElement | null = null;
  try {
    templateImg = await loadSafeImage(bgImage);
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

  // 2. 右侧贴照片区域：object-fit: cover 圆角绘制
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

  // 2b. 将照片框右下角小羊（以及毕业生版的顶部学士帽）叠加在照片最上层，绝不被照片覆盖
  try {
    const sheepOverlay = await loadSafeImage(layout.sheepOverlayPath);
    ctx.drawImage(sheepOverlay, 0, 0, W, H);
  } catch {
    // 忽略可选遮罩加载异常
  }
  if (isGraduate) {
    try {
      const capOverlay = await loadSafeImage(layout.capOverlayPath);
      ctx.drawImage(capOverlay, 0, 0, W, H);
    } catch {
      // 忽略可选遮罩加载异常
    }
  }

  // 3. 左侧动态三行信息（签发人 & 有效期保持底图位置原样呈现）：
  //    - 姓名：x: 0.270, y: 0.355
  //    - 毕业年份：y: 0.435
  //    - 小组号码：y: 0.515
  const trimmedEn = (participant.name_en || '').trim();
  const displayName = trimmedEn
    ? `${participant.name_cn} (${trimmedEn})`
    : participant.name_cn;

  drawAutoFitText(
    ctx,
    displayName,
    layout.name.x * W,
    layout.name.y * H,
    layout.name.maxWidth * W,
    Math.round(layout.name.fontSize * H),
    layout.name.color
  );

  drawAutoFitText(
    ctx,
    formatGraduationSemester(participant.graduation_year),
    layout.graduationYear.x * W,
    layout.graduationYear.y * H,
    layout.graduationYear.maxWidth * W,
    Math.round(layout.graduationYear.fontSize * H),
    layout.graduationYear.color
  );

  drawAutoFitText(
    ctx,
    participant.cell_group,
    layout.cellGroup.x * W,
    layout.cellGroup.y * H,
    layout.cellGroup.maxWidth * W,
    Math.round(layout.cellGroup.fontSize * H),
    layout.cellGroup.color
  );

  // 4. 左下角二维码区域（x: 0.040, y: 0.760, w: 0.135, h: 0.210）：
  //    紧贴左下角白底虚线框，不遮挡上方有效期文字；使用低密度短码 S:<8位> + margin: 2 放大呈现
  const qrPayload = formatQrPayload(participant.id);
  const qrBoxX = layout.qrCode.x * W;
  const qrBoxY = layout.qrCode.y * H;
  const qrBoxW = layout.qrCode.w * W;
  const qrBoxH = layout.qrCode.h * H;
  const qrPadding = layout.qrCode.padding * W;
  const qrRadius = layout.qrCode.borderRadius * W;

  const qrSquareSize = Math.max(
    48,
    Math.min(qrBoxW, qrBoxH) - qrPadding * 2
  );

  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: Math.max(320, Math.round(qrSquareSize * 2)),
    color: {
      dark: '#1F140C',
      light: '#FFFFFF',
    },
  });
  const qrImg = await loadSafeImage(qrDataUrl);

  ctx.save();
  ctx.shadowColor = 'rgba(59, 40, 24, 0.12)';
  ctx.shadowBlur = W * 0.006;
  ctx.shadowOffsetY = H * 0.002;
  traceRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, qrRadius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, qrRadius);
  ctx.strokeStyle = 'rgba(74, 55, 40, 0.18)';
  ctx.lineWidth = Math.max(1.5, W * 0.0015);
  ctx.stroke();
  ctx.restore();

  const qrDrawX = qrBoxX + (qrBoxW - qrSquareSize) / 2;
  const qrDrawY = qrBoxY + (qrBoxH - qrSquareSize) / 2;
  ctx.drawImage(qrImg, qrDrawX, qrDrawY, qrSquareSize, qrSquareSize);

  // 5. 开发者调试参考框线（仅在 ?debug=true 面板勾选时绘制）
  if (showDebugGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.lineWidth = Math.max(2, W * 0.0018);
    ctx.setLineDash([6, 4]);

    // 照片框
    ctx.strokeRect(photoX, photoY, photoW, photoH);
    // 姓名基线
    ctx.beginPath();
    ctx.moveTo(layout.name.x * W, layout.name.y * H);
    ctx.lineTo((layout.name.x + layout.name.maxWidth) * W, layout.name.y * H);
    ctx.stroke();
    // 毕业年份基线
    ctx.beginPath();
    ctx.moveTo(layout.graduationYear.x * W, layout.graduationYear.y * H);
    ctx.lineTo(
      (layout.graduationYear.x + layout.graduationYear.maxWidth) * W,
      layout.graduationYear.y * H
    );
    ctx.stroke();
    // 小组基线
    ctx.beginPath();
    ctx.moveTo(layout.cellGroup.x * W, layout.cellGroup.y * H);
    ctx.lineTo(
      (layout.cellGroup.x + layout.cellGroup.maxWidth) * W,
      layout.cellGroup.y * H
    );
    ctx.stroke();
    // 二维码区域框
    ctx.strokeRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH);
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}
