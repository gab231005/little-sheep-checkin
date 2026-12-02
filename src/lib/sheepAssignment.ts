import { SHEEP_SOUNDS } from '@/config/sheepSounds';
import { AVATAR_BUCKET, getSupabase } from '@/lib/supabase';
import { Participant } from '@/types/participant';

/**
 * 均衡随机分配羊叫声：
 * 1. 查询当前 participants 表中所有已分配的 sheep_sound 计数
 * 2. 找出当前人数最少的一个或多个声音选项
 * 3. 从人数最少的候选项中等概率随机抽取 1 个
 */
export async function assignBalancedSheepSound(): Promise<string> {
  const supabase = getSupabase();
  const counts: Record<string, number> = {};

  for (const sound of SHEEP_SOUNDS) {
    counts[sound.id] = 0;
  }

  const { data, error } = await supabase
    .from('participants')
    .select('sheep_sound');

  if (!error && data) {
    for (const row of data) {
      const soundId = row.sheep_sound?.trim();
      if (soundId && soundId in counts) {
        counts[soundId] += 1;
      }
    }
  }

  const minCount = Math.min(...Object.values(counts));
  const candidates = SHEEP_SOUNDS.filter((s) => counts[s.id] === minCount);
  const chosen =
    candidates[Math.floor(Math.random() * candidates.length)] ?? SHEEP_SOUNDS[0];

  return chosen.id;
}

/**
 * 规范化空白与大小写用于姓名比对
 */
function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * 根据用户输入姓名查询匹配参与者：
 * - 忽略首尾空格和大小写
 * - 优先精确匹配 name_cn 或 name_en 或中英文组合
 * - 若输入同时包含中英文或局部姓名，支持模糊匹配
 */
export async function findParticipantByName(
  rawInput: string
): Promise<Participant | null> {
  const cleaned = rawInput.trim();
  if (!cleaned) return null;

  const supabase = getSupabase();
  const normalizedInput = normalizeText(cleaned);

  // 拉取名单进行精准 + 多模式中英文匹配（欢送会规模通常数十至数百人，前端精排最稳妥且避免特殊字符转义问题）
  const { data, error } = await supabase
    .from('participants')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`查询名单失败：${error.message}`);
  }

  const list = (data ?? []) as Participant[];
  if (list.length === 0) return null;

  // 1. 精确匹配中文名或英文名（忽略大小写与多余空格）
  const exactMatch = list.find((p) => {
    const cn = normalizeText(p.name_cn || '');
    const en = normalizeText(p.name_en || '');
    return (
      (cn && cn === normalizedInput) ||
      (en && en === normalizedInput)
    );
  });
  if (exactMatch) return exactMatch;

  // 2. 精确匹配中英文组合（例如 "王小明 David" / "David 王小明" / "王小明(David)"）
  const compactInput = normalizedInput.replace(/[()（）·\-_,，\s]/g, '');
  const combinedMatch = list.find((p) => {
    const cn = normalizeText(p.name_cn || '').replace(/\s+/g, '');
    const en = normalizeText(p.name_en || '').replace(/\s+/g, '');
    if (!cn || !en) return false;
    return (
      compactInput === `${cn}${en}` ||
      compactInput === `${en}${cn}`
    );
  });
  if (combinedMatch) return combinedMatch;

  // 3. 若输入同时包含中英文或较长文本，支持双向包含模糊匹配
  const hasChinese = /[\u4e00-\u9fff]/.test(cleaned);
  const hasEnglish = /[a-zA-Z]/.test(cleaned);

  if (hasChinese && hasEnglish) {
    const cnPart = (cleaned.match(/[\u4e00-\u9fff]+/g) || []).join('');
    const enPart = normalizeText(
      (cleaned.match(/[a-zA-Z]+/g) || []).join(' ')
    );

    const bilingualFuzzy = list.find((p) => {
      const cn = normalizeText(p.name_cn || '');
      const en = normalizeText(p.name_en || '');
      const cnHit = cnPart && cn && (cn.includes(cnPart) || cnPart.includes(cn));
      const enHit = enPart && en && (en.includes(enPart) || enPart.includes(en));
      return cnHit && enHit;
    });
    if (bilingualFuzzy) return bilingualFuzzy;
  }

  // 4. 兜底模糊匹配（例如英文全名 vs 英文昵称，须至少 2 个字符避免单字误判）
  if (normalizedInput.length >= 2) {
    const fuzzyMatches = list.filter((p) => {
      const cn = normalizeText(p.name_cn || '');
      const en = normalizeText(p.name_en || '');
      return (
        (cn.length >= 2 && (cn.includes(normalizedInput) || normalizedInput.includes(cn))) ||
        (en.length >= 3 && (en.includes(normalizedInput) || normalizedInput.includes(en)))
      );
    });
    if (fuzzyMatches.length === 1) {
      return fuzzyMatches[0];
    }
  }

  return null;
}

/**
 * 上传压缩后的头像到 Supabase Storage `avatars` Bucket 并返回 Public URL
 */
export async function uploadParticipantAvatar(
  participantId: string,
  fileBlob: Blob
): Promise<string> {
  const supabase = getSupabase();
  const fileName = `${participantId}_${Date.now()}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(fileName, fileBlob, {
      contentType: 'image/jpeg',
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`头像上传失败：${uploadError.message}`);
  }

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
}
