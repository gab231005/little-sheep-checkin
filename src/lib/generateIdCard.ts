import QRCode from 'qrcode';
import { CardLayoutConfig, DEFAULT_CARD_LAYOUT } from '@/config/cardLayout';
import { formatQrPayload, Participant } from '@/types/participant';

export interface GenerateIdCardOptions {
  layout?: CardLayoutConfig;
  showDebugGuides?: boolean;
}

/**
 * 安全加载图片：
 * 针对远程图片（如 Supabase Storage）优先通过 fetch -> Blob URL 加载，
 * 并同时设置 crossOrigin = 'anonymous'，彻底杜绝 Tainted Canvas 报错。
 */
async function loadSafeImage(src: string): Promise<HTMLImageElement> {
  let objectUrlToRevoke: string | null = null;
  let targetSrc = src;

  const isRemote = /^https?:\/\//i.test(src);
  if (isRemote) {
    try {
      const response = await fetch(src, { mode: 'cors', cache: 'no-store' });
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
 * 当 public/id-card-template.png 加载异常时的兜底绘本风底图（1296 × 816，对齐 DEFAULT_CARD_LAYOUT）
 */
function drawFallbackTemplate(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.fillStyle = '#FAF3E5';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#B8CE88';
  ctx.fillRect(0, H * 0.78, W, H * 0.22);

  ctx.fillStyle = '#3D2B1F';
  ctx.font = `bold ${Math.round(H * 0.065)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText('【主的小羊】毕业生身份证', W * 0.21, H * 0.09);

  ctx.font = `bold ${Math.round(H * 0.06)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.fillText('《咩有散场，爱不打烊》', W * 0.13, H * 0.22);

  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold ${Math.round(H * 0.038)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.fillText('姓名 (Name) :', W * 0.105, H * 0.388);
  ctx.strokeStyle = '#3D2B1F';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.277, H * 0.397);
  ctx.lineTo(W * 0.544, H * 0.397);
  ctx.stroke();

  ctx.fillText('身份 (Identity) : 耶稣的小羊 · 2026届毕业生', W * 0.105, H * 0.462);

  ctx.fillText('小组号码 (Cell Group) :', W * 0.105, H * 0.531);
  ctx.beginPath();
  ctx.moveTo(W * 0.373, H * 0.54);
  ctx.lineTo(W * 0.59, H * 0.54);
  ctx.stroke();

  // 右侧照片框
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  traceRoundedRect(ctx, W * 0.707, H * 0.309, W * 0.22, H * 0.325, W * 0.012);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([8, 6]);
  traceRoundedRect(ctx, W * 0.715, H * 0.321, W * 0.204, H * 0.302, W * 0.008);
  ctx.stroke();
  ctx.restore();

  // 左下角白底虚线框
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  traceRoundedRect(ctx, W * 0.043, H * 0.773, W * 0.132, H * 0.184, W * 0.014);
  ctx.fill();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = '#8C857B';
  traceRoundedRect(ctx, W * 0.049, H * 0.783, W * 0.12, H * 0.164, W * 0.01);
  ctx.stroke();
  ctx.restore();
}

/**
 * 自适应字号单行绘制：超长时自动缩小字号，避免溢出横线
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

  // 1. 加载底图，Canvas 尺寸严格采用底图 naturalWidth × naturalHeight
  let templateImg: HTMLImageElement | null = null;
  try {
    templateImg = await loadSafeImage(layout.templatePath);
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
    drawFallbackTemplate(ctx, W, H);
  }

  // 2. 个人照片：先填充纯白底遮住底图虚线框内“小羊美照 (贴照片处) PHOTO HERE”，再圆角 cover 裁切绘制照片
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

  // 3. 姓名：若有英文名则显示 `${name_cn} (${name_en})`，否则仅显示 `${name_cn}`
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

  // 4. 小组号码：直接填 001 / 003 / 005（不加 JG-20261219- 前缀）
  drawAutoFitText(
    ctx,
    participant.cell_group,
    layout.cellGroup.x * W,
    layout.cellGroup.y * H,
    layout.cellGroup.maxWidth * W,
    Math.round(layout.cellGroup.fontSize * H),
    layout.cellGroup.color
  );

  // 5. 毕业年份覆盖处理（默认底图印有“耶稣的小羊 · 2026届毕业生”，非 2026 或开启覆盖时遮盖 2026 重绘）
  if (
    participant.graduation_year !== 2026 ||
    layout.graduationYear.overrideGraduationYear
  ) {
    const gyX = layout.graduationYear.x * W;
    const gyY = layout.graduationYear.y * H;
    const gyW = layout.graduationYear.w * W;
    const gyH = layout.graduationYear.h * H;

    ctx.save();
    ctx.fillStyle = layout.graduationYear.bgColor;
    ctx.fillRect(gyX, gyY, gyW, gyH);

    ctx.fillStyle = layout.graduationYear.color;
    ctx.font = `700 ${Math.round(
      layout.graduationYear.fontSize * H
    )}px "Hiragino Sans GB", "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      String(participant.graduation_year),
      gyX + gyW / 2,
      gyY + gyH / 2 + gyH * 0.04
    );
    ctx.restore();
  }

  // 6. 左下角白底虚线框区域：先用纯白圆角底遮盖底图框内预设的占位条形码，再居中绘制正方形高容错二维码
  const qrPayload = formatQrPayload(participant.id);
  const qrBoxX = layout.qrCode.x * W;
  const qrBoxY = layout.qrCode.y * H;
  const qrBoxW = layout.qrCode.w * W;
  const qrBoxH = layout.qrCode.h * H;
  const qrPadding = layout.qrCode.padding * W;
  const qrRadius = layout.qrCode.borderRadius * W;

  const qrSquareSize = Math.max(
    24,
    Math.min(qrBoxW, qrBoxH) - qrPadding * 2
  );

  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    errorCorrectionLevel: 'H',
    margin: 0,
    width: Math.max(256, Math.round(qrSquareSize * 2)),
    color: {
      dark: '#2D1E12',
      light: '#FFFFFF',
    },
  });
  const qrImg = await loadSafeImage(qrDataUrl);

  ctx.save();
  traceRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, qrRadius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  const qrDrawX = qrBoxX + (qrBoxW - qrSquareSize) / 2;
  const qrDrawY = qrBoxY + (qrBoxH - qrSquareSize) / 2;
  ctx.drawImage(qrImg, qrDrawX, qrDrawY, qrSquareSize, qrSquareSize);

  // 7. 调试辅助参考线（仅在 ?debug=true 面板勾选参考线时显示）
  if (showDebugGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.lineWidth = Math.max(2, W * 0.0018);
    ctx.setLineDash([6, 4]);

    // 照片框
    ctx.strokeRect(photoX, photoY, photoW, photoH);
    // 姓名基线与最大宽度
    ctx.beginPath();
    ctx.moveTo(layout.name.x * W, layout.name.y * H);
    ctx.lineTo((layout.name.x + layout.name.maxWidth) * W, layout.name.y * H);
    ctx.stroke();
    // 小组号码基线
    ctx.beginPath();
    ctx.moveTo(layout.cellGroup.x * W, layout.cellGroup.y * H);
    ctx.lineTo(
      (layout.cellGroup.x + layout.cellGroup.maxWidth) * W,
      layout.cellGroup.y * H
    );
    ctx.stroke();
    // 年份覆盖框
    ctx.strokeRect(
      layout.graduationYear.x * W,
      layout.graduationYear.y * H,
      layout.graduationYear.w * W,
      layout.graduationYear.h * H
    );
    // 二维码遮盖框
    ctx.strokeRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH);
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}
