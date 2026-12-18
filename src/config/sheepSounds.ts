export interface SheepSoundConfig {
  id: string;
  label: string;
  file: string;
}

export const SHEEP_SOUNDS: SheepSoundConfig[] = [
  { id: 'sheep_1', label: '1号小羊', file: '/sheep%20sound/1.mp4' },
  { id: 'sheep_2', label: '2号小羊', file: '/sheep%20sound/2.mp4' },
  { id: 'sheep_3', label: '3号小羊', file: '/sheep%20sound/3.mp4' },
  { id: 'sheep_4', label: '4号小羊', file: '/sheep%20sound/4.mp4' },
  { id: 'sheep_5', label: '5号小羊', file: '/sheep%20sound/5.mp4' },
  { id: 'sheep_6', label: '6号小羊', file: '/sheep%20sound/6.mp4' },
  { id: 'sheep_7', label: '7号小羊', file: '/sheep%20sound/7.mp4' },
];

export function getSheepSoundById(soundId?: string | null): SheepSoundConfig {
  const matched = SHEEP_SOUNDS.find((item) => item.id === soundId);
  return matched ?? SHEEP_SOUNDS[0];
}
