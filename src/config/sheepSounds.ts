export interface SheepSoundConfig {
  id: string;
  label: string;
  file: string;
}

export const SHEEP_SOUNDS: SheepSoundConfig[] = [
  { id: 'sheep_1', label: 'A组 · 元气小羊', file: '/sounds/sheep_1.mp3' },
  { id: 'sheep_2', label: 'B组 · 温柔小羊', file: '/sounds/sheep_2.mp3' },
  { id: 'sheep_3', label: 'C组 · 搞怪小羊', file: '/sounds/sheep_3.mp3' },
  { id: 'sheep_4', label: 'D组 · 沉稳小羊', file: '/sounds/sheep_4.mp3' },
];

export function getSheepSoundById(soundId?: string | null): SheepSoundConfig {
  const matched = SHEEP_SOUNDS.find((item) => item.id === soundId);
  return matched ?? SHEEP_SOUNDS[0];
}
