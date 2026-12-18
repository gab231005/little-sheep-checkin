import type { Html5Qrcode } from 'html5-qrcode';

/**
 * 浏览器 lib.dom 尚未内置 zoom / torch / focusMode 等 Image Capture 扩展字段，这里做类型补充。
 */
export interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  zoom?: { min: number; max: number; step?: number };
  torch?: boolean;
  focusMode?: string[];
}

export interface ZoomCapability {
  min: number;
  max: number;
  step: number;
}

export interface CameraFeatureSupport {
  zoom: ZoomCapability | null;
  torch: boolean;
  continuousFocus: boolean;
}

/** 扫码默认放大倍率（让招待员在 15~20cm 清晰对焦距离也能看清 1cm 小码） */
export const DEFAULT_SCAN_ZOOM = 2.0;

/**
 * 高清后置摄像头约束：优先 1920×1080，facingMode 使用 ideal 避免无后置镜头的设备直接报错。
 * 注意：连续对焦不放在初始约束中，而是在启动后检测 capabilities 再按需应用，防止部分机型 OverconstrainedError。
 */
export function buildHdVideoConstraints(
  facing: 'environment' | 'user'
): MediaTrackConstraints {
  return {
    facingMode: { ideal: facing },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  };
}

/**
 * 读取当前运行中摄像头轨道的能力（未运行或浏览器不支持时返回空对象，不会抛错）
 */
export function readTrackCapabilities(
  scanner: Html5Qrcode | null
): ExtendedTrackCapabilities {
  if (!scanner) return {};
  try {
    return (scanner.getRunningTrackCapabilities() ?? {}) as ExtendedTrackCapabilities;
  } catch {
    return {};
  }
}

export function detectCameraFeatures(
  caps: ExtendedTrackCapabilities
): CameraFeatureSupport {
  const zoomCap = caps.zoom;
  const zoom =
    zoomCap &&
    typeof zoomCap.min === 'number' &&
    typeof zoomCap.max === 'number' &&
    zoomCap.max > zoomCap.min
      ? {
          min: zoomCap.min,
          max: zoomCap.max,
          step: zoomCap.step && zoomCap.step > 0 ? zoomCap.step : 0.1,
        }
      : null;

  return {
    zoom,
    torch: caps.torch === true,
    continuousFocus:
      Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous'),
  };
}

/**
 * 通过 advanced 约束安全地应用单项高级相机参数（zoom / torch / focusMode），失败返回 false 而不是抛错
 */
export async function applyAdvancedConstraint(
  scanner: Html5Qrcode | null,
  constraint: Record<string, unknown>
): Promise<boolean> {
  if (!scanner) return false;
  try {
    await scanner.applyVideoConstraints({
      advanced: [constraint as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}

export function clampZoom(value: number, cap: ZoomCapability): number {
  const clamped = Math.min(cap.max, Math.max(cap.min, value));
  // 对齐到设备支持的步进，避免部分机型拒绝非整步值
  const steps = Math.round((clamped - cap.min) / cap.step);
  return Number((cap.min + steps * cap.step).toFixed(2));
}

/**
 * 将超大照片按最长边缩放，生成备用识别图（超高像素照片有时噪点过多导致 JS 解码失败，缩小后反而更易识别）
 */
export async function downscaleImageFile(
  file: File,
  maxSide: number
): Promise<File | null> {
  try {
    const bitmapUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = bitmapUrl;
    });
    URL.revokeObjectURL(bitmapUrl);

    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    if (!longest || longest <= maxSide) return null;

    const scale = maxSide / longest;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.92)
    );
    return blob ? new File([blob], `scaled_${maxSide}.jpg`, { type: 'image/jpeg' }) : null;
  } catch {
    return null;
  }
}
