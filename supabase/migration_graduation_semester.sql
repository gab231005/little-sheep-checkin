-- ============================================================================
-- 升级脚本：将 participants.graduation_year 从 integer 改为 text（支持 '2027 SEM 1' 等学期格式）
-- 若你之前已经在 Supabase 中建过 participants 表，请在 Supabase SQL Editor 运行以下语句：
-- ============================================================================

alter table participants
  alter column graduation_year type text using graduation_year::text,
  alter column graduation_year set default '2027 SEM 1';
