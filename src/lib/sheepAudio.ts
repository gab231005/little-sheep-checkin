import { getSheepSoundById } from '@/config/sheepSounds';

// 极短静音 WAV Data URI，用于移动端点击时解锁 HTMLAudioElement 自动播放策略
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudioContext: AudioContext | null = null;
let reusableAudioElement: HTMLAudioElement | null = null;
const missingAudioFiles = new Set<string>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioContext) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      sharedAudioContext = new AudioCtx();
    }
  }
  return sharedAudioContext;
}

/**
 * 在用户点击手势中调用（例如招待员点击“开始扫码迎宾”），
 * 同时解锁 Web Audio API 与 HTML5 Audio 自动播放限制。
 */
export async function unlockAudioPlayback(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    }
  } catch {
    // 忽略解锁异常
  }

  try {
    if (!reusableAudioElement) {
      reusableAudioElement = new Audio();
      reusableAudioElement.preload = 'auto';
    }
    reusableAudioElement.src = SILENT_WAV_DATA_URI;
    reusableAudioElement.volume = 0.01;
    await reusableAudioElement.play();
    reusableAudioElement.pause();
    reusableAudioElement.currentTime = 0;
    reusableAudioElement.volume = 1;
  } catch {
    // 忽略静音解锁异常
  }
}

/**
 * Web Audio API 合成可爱的“咩~”占位提示音（当 public/sounds/*.mp3 尚未放入时作为 fallback）
 * 四种分组拥有各自不同的音高、颤音速度与情绪色彩，方便现场前测试区分。
 */
async function playSynthesizedBleat(soundId: string): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  const presets: Record<
    string,
    { baseFreq: number; endFreq: number; vibratoHz: number; vibratoDepth: number; duration: number; doubleBleat?: boolean }
  > = {
    // A组 · 元气小羊：明亮欢快双声“咩咩~！”
    sheep_1: {
      baseFreq: 440,
      endFreq: 495,
      vibratoHz: 15,
      vibratoDepth: 22,
      duration: 0.34,
      doubleBleat: true,
    },
    // B组 · 温柔小羊：柔和绵长“咩~~~”
    sheep_2: {
      baseFreq: 370,
      endFreq: 340,
      vibratoHz: 11,
      vibratoDepth: 14,
      duration: 0.68,
    },
    // C组 · 搞怪小羊：上扬俏皮颤音“咩？！~”
    sheep_3: {
      baseFreq: 330,
      endFreq: 540,
      vibratoHz: 20,
      vibratoDepth: 35,
      duration: 0.58,
    },
    // D组 · 沉稳小羊：低沉厚实“咩——”
    sheep_4: {
      baseFreq: 235,
      endFreq: 210,
      vibratoHz: 10,
      vibratoDepth: 12,
      duration: 0.65,
    },
  };

  const preset = presets[soundId] ?? presets.sheep_1;

  const triggerSingleBleat = (startTime: number, dur: number) => {
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const vibrato = ctx.createOscillator();
    const vibratoGain = ctx.createGain();
    const formantFilter = ctx.createBiquadFilter();
    const masterGain = ctx.createGain();

    // 锯齿波 + 三角波模拟羊嗓音谐波，配合带通共振峰模拟 "ae / 咩" 元音
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(preset.baseFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(preset.endFreq, startTime + dur);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(preset.baseFreq * 2, startTime);
    subOsc.frequency.exponentialRampToValueAtTime(
      preset.endFreq * 1.98,
      startTime + dur
    );

    // 羊叫标志性的快速喉部颤音
    vibrato.type = 'sine';
    vibrato.frequency.setValueAtTime(preset.vibratoHz, startTime);
    vibratoGain.gain.setValueAtTime(preset.vibratoDepth, startTime);
    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc.frequency);
    vibratoGain.connect(subOsc.frequency);

    // 元音共振峰滤波
    formantFilter.type = 'bandpass';
    formantFilter.frequency.setValueAtTime(1150, startTime);
    formantFilter.frequency.linearRampToValueAtTime(920, startTime + dur);
    formantFilter.Q.setValueAtTime(2.4, startTime);

    // 音量包络
    masterGain.gain.setValueAtTime(0.001, startTime);
    masterGain.gain.linearRampToValueAtTime(0.38, startTime + 0.045);
    masterGain.gain.setValueAtTime(0.34, startTime + dur * 0.65);
    masterGain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(formantFilter);
    subOsc.connect(formantFilter);
    formantFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc.start(startTime);
    subOsc.start(startTime);
    vibrato.start(startTime);

    osc.stop(startTime + dur + 0.02);
    subOsc.stop(startTime + dur + 0.02);
    vibrato.stop(startTime + dur + 0.02);
  };

  const now = ctx.currentTime + 0.01;
  triggerSingleBleat(now, preset.duration);
  if (preset.doubleBleat) {
    triggerSingleBleat(now + preset.duration + 0.09, preset.duration * 1.15);
  }
}

/**
 * 播放指定羊叫声：优先播放 `public/sounds/*.mp3`，
 * 若文件不存在或加载失败，自动切换为 Web Audio API 合成羊叫声 fallback。
 */
export async function playSheepSound(soundId?: string | null): Promise<void> {
  if (typeof window === 'undefined') return;

  const config = getSheepSoundById(soundId);
  const fileUrl = config.file;

  if (!missingAudioFiles.has(fileUrl)) {
    try {
      const headRes = await fetch(fileUrl, { method: 'HEAD' });
      const contentType = headRes.headers.get('content-type') || '';
      // 确保真实音频存在且不是 404 HTML 页面
      if (headRes.ok && !contentType.includes('text/html')) {
        const audio = reusableAudioElement ?? new Audio();
        reusableAudioElement = audio;
        audio.pause();
        audio.src = fileUrl;
        audio.currentTime = 0;
        audio.volume = 1;
        await audio.play();
        return;
      } else {
        missingAudioFiles.add(fileUrl);
      }
    } catch {
      missingAudioFiles.add(fileUrl);
    }
  }

  await playSynthesizedBleat(config.id);
}
