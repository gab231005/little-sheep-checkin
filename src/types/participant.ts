export type CellGroup = '001' | '003' | '005';

export const CELL_GROUPS: CellGroup[] = ['001', '003', '005'];

export interface Participant {
  id: string;
  name_cn: string;
  name_en: string;
  cell_group: CellGroup;
  graduation_year: number;
  photo_url: string | null;
  sheep_sound: string;
  is_checked_in: boolean;
  checked_in_at: string | null;
  created_at: string;
  updated_at: string;
}

export const QR_PREFIX = 'SHEEP_ID:';

export function formatQrPayload(id: string): string {
  return `${QR_PREFIX}${id}`;
}

export function parseQrPayload(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed.toUpperCase().startsWith(QR_PREFIX)) {
    return null;
  }
  const id = trimmed.slice(QR_PREFIX.length).trim();
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id) ? id : null;
}
