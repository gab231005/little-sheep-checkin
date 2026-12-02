-- ============================================================================
-- 【主的小羊】《咩有散场，爱不打烊》2026届毕业生欢送会签到与身份证生成系统
-- 沙巴卫理公会翠华园主恩堂
-- Supabase 数据库结构与 Storage Bucket 权限配置脚本
-- ============================================================================

-- 1. 创建 participants 参与者表
create table if not exists participants (
  id uuid default gen_random_uuid() primary key,
  name_cn text not null,                  -- 中文姓名
  name_en text default '',                -- 英文姓名
  cell_group text not null check (cell_group in ('001', '003', '005')), -- 小组：仅 001 / 003 / 005
  graduation_year text not null default '2027 SEM 1', -- 毕业年份与学期，如 '2027 SEM 1', '2027 SEM 2', '2028 SEM 1' 等
  photo_url text,                         -- Supabase Storage 头像链接
  sheep_sound text not null default '',   -- 分配的羊叫声标识，如 'sheep_1', 'sheep_2', 'sheep_3', 'sheep_4'（预导入可留空，首次生成时自动均衡分配）
  is_checked_in boolean default false,    -- 招待员是否已扫码签到
  checked_in_at timestamptz,              -- 签到时间
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 自动维护 updated_at 时间戳
create or replace function update_participants_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_participants_updated_at on participants;
create trigger trg_participants_updated_at
before update on participants
for each row
execute function update_participants_updated_at();

-- 常用查询索引
create index if not exists idx_participants_name_cn on participants (name_cn);
create index if not exists idx_participants_name_en on participants (lower(name_en));
create index if not exists idx_participants_is_checked_in on participants (is_checked_in);

-- 开启 RLS 并允许免登录匿名读写（禁止匿名删除）
alter table participants enable row level security;

drop policy if exists "Allow public read" on participants;
create policy "Allow public read" on participants
  for select to anon using (true);

drop policy if exists "Allow public insert" on participants;
create policy "Allow public insert" on participants
  for insert to anon with check (true);

drop policy if exists "Allow public update" on participants;
create policy "Allow public update" on participants
  for update to anon using (true) with check (true);


-- ============================================================================
-- 2. Storage Bucket 配置说明（avatars 公共存储桶）
-- ============================================================================
-- 方式 A（推荐，直接随本 SQL 执行创建）：
-- 创建名为 `avatars` 的 Public Bucket，并开放 anon 角色的 SELECT 与 INSERT（及覆盖上传所需的 UPDATE）权限。
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "Allow public avatar select" on storage.objects;
create policy "Allow public avatar select" on storage.objects
  for select to anon
  using (bucket_id = 'avatars');

drop policy if exists "Allow public avatar insert" on storage.objects;
create policy "Allow public avatar insert" on storage.objects
  for insert to anon
  with check (bucket_id = 'avatars');

drop policy if exists "Allow public avatar update" on storage.objects;
create policy "Allow public avatar update" on storage.objects
  for update to anon
  using (bucket_id = 'avatars')
  with check (bucket_id = 'avatars');

-- 方式 B（Supabase 控制台手动配置）：
-- 1) 进入 Supabase Dashboard -> Storage -> New Bucket
-- 2) Bucket 名称填写 `avatars`，勾选 **Public bucket** 并保存
-- 3) 进入 Storage -> Policies -> 在 `avatars` 下新建 Policy：
--    - Allowed operations 勾选 `SELECT` 和 `INSERT`（可选勾选 `UPDATE`）
--    - Target roles 选择 `anon`
--    - USING / WITH CHECK 表达式保持默认 `(bucket_id = 'avatars')` 即可
