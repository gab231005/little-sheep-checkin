import { getSheepSoundById } from '@/config/sheepSounds';

// 极短静音 WAV Data URI，用于移动端点击时解锁 HTMLAudioElement 自动播放策略
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

// 最小触发间隔（ms），防止极速连点导致移动端浏览器拒绝播放
const MIN_PLAY_INTERVAL_MS = 180;

// 按文件路径缓存 Audio 实例，避免重复点击时重新发起网络请求
const audioCache = new Map<string, HTMLAudioElement>();
let currentAudio: HTMLAudioElement | null = null;
let unlockAudioElement: HTMLAudioElement | null = null;
let lastPlayTimestamp = 0;

function getOrCreateAudio(fileUrl: string): HTMLAudioElement {
  const cached = audioCache.get(fileUrl);
  if (cached) {
    return cached;
  }

  const audio = new Audio(fileUrl);
  audio.preload = 'auto';
  audio.setAttribute('playsinline', 'true');
  audio.setAttribute('webkit-playsinline', 'true');
  audioCache.set(fileUrl, audio);
  return audio;
}

/**
 * 立即停止当前正在播放的羊叫声并将进度归零
 */
export function stopSheepSound(): void {
  if (!currentAudio) return;

  try {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  } catch {
    // 忽略停止时的状态异常
  } finally {
    currentAudio = null;
  }
}

/**
 * 在用户点击手势中调用（例如招待员点击“开始扫码迎宾”），
 * 解锁移动端浏览器 HTML5 Audio 自动播放限制。
 */
export async function unlockAudioPlayback(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    if (!unlockAudioElement) {
      unlockAudioElement = new Audio(SILENT_WAV_DATA_URI);
      unlockAudioElement.preload = 'auto';
      unlockAudioElement.setAttribute('playsinline', 'true');
      unlockAudioElement.setAttribute('webkit-playsinline', 'true');
    }
    unlockAudioElement.volume = 0.01;
    await unlockAudioElement.play();
    unlockAudioElement.pause();
    unlockAudioElement.currentTime = 0;
  } catch {
    // 忽略静音解锁异常
  }
}

/**
 * 播放指定羊叫声（全局单例 + 缓存实例 + 180ms 节流防连点）：
 * - 绝不回退到 Web Audio API 合成电子音
 * - 正常打断产生的 AbortError 静默忽略，其他错误仅 console.warn
 */
export async function playSheepSound(soundId?: string | null): Promise<void> {
  if (typeof window === 'undefined') return;

  const now = Date.now();
  if (now - lastPlayTimestamp < MIN_PLAY_INTERVAL_MS) {
    return;
  }
  lastPlayTimestamp = now;

  // 先暂停并归零上一段正在播放的声音，防止叠音
  stopSheepSound();

  const config = getSheepSoundById(soundId);
  const audio = getOrCreateAudio(config.file);

  try {
    audio.currentTime = 0;
    audio.volume = 1;
    currentAudio = audio;
    await audio.play();
  } catch (err) {
    const errorName =
      err instanceof Error
        ? err.name
        : typeof err === 'object' && err !== null && 'name' in err
          ? String((err as { name: unknown }).name)
          : '';

    // 快速连点打断上一次 play() 会触发 AbortError，属于正常现象直接忽略
    if (errorName === 'AbortError') {
      return;
    }

    console.warn('[sheepAudio] 播放羊叫声失败:', config.file, err);
  }
}
