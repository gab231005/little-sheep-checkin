# 🐑 【主的小羊】毕业生欢送会签到与身份证生成系统

> **《咩有散场，爱不打烊》2026届毕业生欢送会** · 沙巴卫理公会翠华园主恩堂

基于 **Next.js (App Router) + TypeScript + Tailwind CSS + Supabase** 开发的免登录、移动端优先（Mobile-First）活动互动系统，支持现场拍照/选图自动压缩、姓名匹配与新小羊补充登记、均衡随机分配羊叫声分组、高清 Canvas 小羊身份证合成下载，以及招待员大屏/手机扫码自动播放专属羊叫声迎宾。

---

## 一、核心页面路由一览

| 路由 | 用途说明 |
| :--- | :--- |
| `/` | **参与者入口页**：上传/自拍照片（自动压缩至 `≤800px` / `≤200KB`）、输入中英文名智能匹配名单或补充资料生成身份证 |
| `/card/[id]` | **小羊身份证结果页**：羊角花边头像点按播放羊叫声、现场签到二维码、高清 PNG 身份证合成下载（含微信/iOS Safari 长按保存弹窗） |
| `/card/[id]?debug=true` | **坐标可视化微调模式**：滑块实时调整照片、姓名、小组号、毕业年份与二维码比例坐标并一键复制 JSON（也可免库访问 `/card/demo?debug=true` 预览） |
| `/usher` | **招待员扫码迎宾页**：一键解锁移动端音频自动播放与后置摄像头、实时签到人数统计、备用手动姓名搜索签到、全屏欢庆迎宾卡片 |

---

## 二、身份证底图与音频文件放置路径

### 1. 身份证设计底图
- **放置路径**：`public/id-card-template.png`
- **尺寸建议**：横向 `4:3` 高清 PNG（如 `1600×1200` 或 `1024×768`），Canvas 合成引擎会自动读取底图原始 `naturalWidth × naturalHeight` 绘制，确保高清不模糊。
- **坐标对齐微调**：替换为你自己的正式设计稿后，在浏览器访问 `/card/demo?debug=true`（或任意真实参与者 `/card/[id]?debug=true`），展开底部调试面板拖动滑块对齐后，点击 **“复制 JSON 配置”** 粘贴覆盖至 `src/config/cardLayout.ts` 中的 `DEFAULT_CARD_LAYOUT` 即可。

### 2. 羊叫声音频文件
- **放置路径**：`public/sounds/` 目录下放入对应的 MP3 文件：
  - `public/sounds/sheep_1.mp3`（A组 · 元气小羊）
  - `public/sounds/sheep_2.mp3`（B组 · 温柔小羊）
  - `public/sounds/sheep_3.mp3`（C组 · 搞怪小羊）
  - `public/sounds/sheep_4.mp3`（D组 · 沉稳小羊）
- **分组增减配置**：可在 `src/config/sheepSounds.ts` 的 `SHEEP_SOUNDS` 数组中自由增减分组或修改名称。
- **测试兜底机制**：若 `public/sounds/*.mp3` 尚未放入真实音频，系统会自动启用内置的 **Web Audio API 合成羊叫声**（4 个组别音高与颤音各不相同），不会报错。

---

## 三、Supabase 建表与 Storage Bucket 配置步骤

1. 登录 [Supabase Dashboard](https://supabase.com/dashboard) 并创建一个新项目。
2. 进入左侧菜单 **SQL Editor** -> **New query**，将本项目根目录下的 [`supabase/schema.sql`](./supabase/schema.sql) 完整复制进去并点击 **Run**：
   - 自动创建 `participants` 表与查询索引；
   - 开启 RLS 并配置允许 `anon` 匿名 `SELECT` / `INSERT` / `UPDATE` 策略（禁止匿名删除）；
   - 自动创建名为 `avatars` 的 **Public Bucket**，并配置允许 `anon` 对 `avatars` 执行 `SELECT`、`INSERT`、`UPDATE` 的存储策略。
3. *(若希望通过控制台手动检查 Bucket)*：进入左侧 **Storage**，确认存在名为 `avatars` 且标记为 **Public** 的存储桶，并在 **Policies** 中确认 `anon` 拥有 `SELECT` 与 `INSERT` 权限。
4. *(可选：预导入毕业生名单)*：在 **Table Editor -> `participants`** 导入 CSV 时，`sheep_sound` 字段可留空（默认 `''`），参与者在现场首次生成身份证时系统会自动按当前最少人数均衡随机分配。

---

## 四、本地启动与 Vercel 部署环境变量

### 1. 本地开发
将 `.env.local.example` 复制为 `.env.local` 并填入 Supabase 项目的 URL 与 Anon Key（在 Supabase Dashboard -> **Project Settings -> API** 中获取）：

```bash
cp .env.local.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI...
```

启动开发服务器：

```bash
npm install
npm run dev
```

### 2. 部署到 Vercel
1. 将本项目代码推送到 GitHub / GitLab 仓库。
2. 在 [Vercel](https://vercel.com) 导入该仓库（Framework Preset 自动识别为 **Next.js**）。
3. 在 **Environment Variables** 中添加以下两个环境变量：
   - `NEXT_PUBLIC_SUPABASE_URL`：你的 Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`：你的 Supabase `anon` `public` API Key
4. 点击 **Deploy** 完成部署（Vercel 自动启用 HTTPS，确保手机端摄像头扫码功能正常调用）。
