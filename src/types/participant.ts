export type CellGroup = '001' | '003' | '005';

export const CELL_GROUPS: CellGroup[] = ['001', '003', '005'];

/**
 * 毕业生判定基准：毕业年份为 2027 SEM 1 的均为本届毕业生
 */
export const GRADUATE_COHORT = '2027 SEM 1';

/**
 * 预设毕业年份与学期选项（每年两个 SEM：SEM 1 / SEM 2）
 */
export const GRADUATION_SEMESTER_OPTIONS: string[] = [
  '2027 SEM 1',
  '2027 SEM 2',
  '2028 SEM 1',
  '2028 SEM 2',
  '2029 SEM 1',
  '2029 SEM 2',
  '2030 SEM 1',
  '2030 SEM 2',
  '2031 SEM 1',
  '2031 SEM 2',
  '2032 SEM 1',
  '2032 SEM 2',
];

export interface Participant {
  id: string;
  name_cn: string;
  name_en: string;
  cell_group: CellGroup;
  graduation_year: string;
  is_graduate?: boolean | null;
  photo_url: string | null;
  sheep_sound: string;
  is_checked_in: boolean;
  checked_in_at: string | null;
  created_at: string;
  updated_at: string;
}

export const QR_PREFIX = 'SHEEP_ID:';
export const SHORT_QR_PREFIX = 'S:';

export type ParsedQrPayload =
  | { type: 'uuid'; id: string }
  | { type: 'prefix'; prefix: string };

/**
 * 规范化毕业年份显示（例如将 '2027 SEM1' / '2027 sem 1' 统一规范为 '2027 SEM 1'）
 */
export function formatGraduationSemester(
  raw: string | number | null | undefined
): string {
  const str = String(raw ?? '').trim();
  if (!str) return GRADUATE_COHORT;

  const match = str.match(/^(\d{4})\s*SEM\s*([12])$/i);
  if (match) {
    return `${match[1]} SEM ${match[2]}`;
  }
  return str;
}

/**
 * 判断该参与者是否为毕业生：
 * 毕业年份为 2027 SEM 1（兼容忽略空格与大小写，如 '2027 SEM1'）即判定为毕业生。
 */
export function isGraduateByYear(
  graduationYear: string | number | null | undefined
): boolean {
  const compact = String(graduationYear ?? '')
    .replace(/\s+/g, '')
    .toUpperCase();
  return compact === '2027SEM1';
}

/**
 * 综合判断参与者是否为毕业生：
 * 若数据库记录明确带有布尔值 `is_graduate` 字段则优先以该字段为准；
 * 否则按 `graduation_year` 是否为 `2027 SEM 1` 判定。
 */
export function isParticipantGraduate(
  participant: Pick<Participant, 'graduation_year' | 'is_graduate'>
): boolean {
  if (typeof participant.is_graduate === 'boolean') {
    return participant.is_graduate;
  }
  return isGraduateByYear(participant.graduation_year);
}

/**
 * 新版低密度短码：仅 10 个字符（S:<UUID前8位>），让 QR 码变为 Version 1（21×21），黑点更粗更易扫
 */
export function formatQrPayload(id: string): string {
  return `${SHORT_QR_PREFIX}${id.slice(0, 8)}`;
}

/**
 * 兼容解析新旧两种二维码格式：
 * - 新短码：`S:<8位十六进制前缀>` -> { type: 'prefix', prefix }
 * - 旧长码：`SHEEP_ID:<完整UUID>` -> { type: 'uuid', id }
 */
export function parseQrPayload(raw: string): ParsedQrPayload | null {
  const trimmed = raw.trim();
  const upper = trimmed.toUpperCase();

  if (upper.startsWith(SHORT_QR_PREFIX)) {
    const prefix = trimmed.slice(SHORT_QR_PREFIX.length).trim().toLowerCase();
    if (/^[0-9a-f]{8}$/.test(prefix)) {
      return { type: 'prefix', prefix };
    }
    return null;
  }

  if (upper.startsWith(QR_PREFIX)) {
    const id = trimmed.slice(QR_PREFIX.length).trim();
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id) ? { type: 'uuid', id } : null;
  }

  return null;
}
