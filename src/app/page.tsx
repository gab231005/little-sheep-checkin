'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Camera,
  CheckCircle2,
  Loader2,
  Sparkles,
  UserPlus,
  AlertCircle,
} from 'lucide-react';
import { compressAvatarImage } from '@/lib/imageCompression';
import {
  assignBalancedSheepSound,
  findParticipantByName,
  uploadParticipantAvatar,
} from '@/lib/sheepAssignment';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  CELL_GROUPS,
  CellGroup,
  isGraduateByYear,
} from '@/types/participant';

const YEAR_CHOICES = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033];
const SEM_CHOICES = ['SEM 1', 'SEM 2'] as const;

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 照片与输入状态
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [searchName, setSearchName] = useState('');

  // 未匹配到名单时展开的补充资料表单状态
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [nameCn, setNameCn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [cellGroup, setCellGroup] = useState<CellGroup>('001');
  const [gradYearNum, setGradYearNum] = useState<number>(2027);
  const [gradSem, setGradSem] = useState<'SEM 1' | 'SEM 2'>('SEM 1');

  const graduationSemesterValue = `${gradYearNum} ${gradSem}`;

  // 加载与错误反馈状态
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSelectPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setSelectedFile(file);

    const nextPreview = URL.createObjectURL(file);
    setPreviewUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return nextPreview;
    });
  };

  /**
   * 按钮 1：点击“生成我的小羊身份证 (Generate)”
   * 先查询 participants 表匹配姓名，匹配成功则直接上传更新并跳转，未匹配则平滑展开补充表单
   */
  const handleLookupAndGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isSupabaseConfigured()) {
      setErrorMessage(
        '系统尚未配置 Supabase 环境变量（NEXT_PUBLIC_SUPABASE_URL / ANON_KEY），请先配置 .env.local。'
      );
      return;
    }

    const trimmedName = searchName.trim();
    if (!selectedFile) {
      setErrorMessage('请先点击上方圆圈拍照或上传一张你的可爱照片哦 🐑');
      return;
    }
    if (!trimmedName) {
      setErrorMessage('请输入你的中文姓名或英文姓名');
      return;
    }

    try {
      setLoadingStep('正在羊群名册中寻找你...');
      const matched = await findParticipantByName(trimmedName);

      if (matched) {
        // 情况 A：数据库匹配成功
        setLoadingStep('正在压缩并上传小羊美照...');
        const compressed = await compressAvatarImage(selectedFile);
        const photoUrl = await uploadParticipantAvatar(matched.id, compressed);

        // 若预导入名单中 sheep_sound 为空则按均衡随机规则分配，若已有则保持不变
        let finalSheepSound = matched.sheep_sound?.trim() || '';
        if (!finalSheepSound) {
          setLoadingStep('正在为你分配专属羊叫声...');
          finalSheepSound = await assignBalancedSheepSound();
        }

        setLoadingStep('正在生成你的小羊身份证...');
        const supabase = getSupabase();
        const { error: updateErr } = await supabase
          .from('participants')
          .update({
            photo_url: photoUrl,
            sheep_sound: finalSheepSound,
          })
          .eq('id', matched.id);

        if (updateErr) {
          throw new Error(`更新资料失败：${updateErr.message}`);
        }

        router.push(`/card/${matched.id}`);
        return;
      }

      // 情况 B：未匹配到，保留已选照片与姓名，展开补充资料表单
      const hasChinese = /[\u4e00-\u9fff]/.test(trimmedName);
      const hasEnglish = /[a-zA-Z]/.test(trimmedName);

      if (hasChinese && !hasEnglish) {
        setNameCn(trimmedName);
      } else if (hasEnglish && !hasChinese) {
        setNameEn(trimmedName);
      } else {
        const cnExtracted = (trimmedName.match(/[\u4e00-\u9fff]+/g) || []).join('');
        const enExtracted = (trimmedName.match(/[a-zA-Z\s]+/g) || [])
          .join(' ')
          .trim();
        setNameCn(cnExtracted);
        setNameEn(enExtracted);
      }

      setShowRegisterForm(true);
      setLoadingStep(null);
    } catch (err) {
      setLoadingStep(null);
      setErrorMessage(
        err instanceof Error ? err.message : '处理过程中发生未知错误，请重试'
      );
    }
  };

  /**
   * 按钮 2：情况 B 补充个人资料后确认提交
   */
  const handleRegisterAndGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!selectedFile) {
      setErrorMessage('请先点击上方圆圈拍照或选择一张个人照片');
      return;
    }
    const cleanCn = nameCn.trim();
    const cleanEn = nameEn.trim();
    if (!cleanCn) {
      setErrorMessage('请填写你的中文姓名（必填）');
      return;
    }

    try {
      const newId = crypto.randomUUID();

      setLoadingStep('正在压缩并上传小羊美照...');
      const compressed = await compressAvatarImage(selectedFile);
      const photoUrl = await uploadParticipantAvatar(newId, compressed);

      setLoadingStep('正在均衡分配你的专属羊叫声...');
      const assignedSound = await assignBalancedSheepSound();

      setLoadingStep('正在为你登记并制作小羊身份证...');
      const supabase = getSupabase();
      const { error: insertErr } = await supabase.from('participants').insert({
        id: newId,
        name_cn: cleanCn,
        name_en: cleanEn,
        cell_group: cellGroup,
        graduation_year: graduationSemesterValue,
        photo_url: photoUrl,
        sheep_sound: assignedSound,
      });

      if (insertErr) {
        throw new Error(`创建档案失败：${insertErr.message}`);
      }

      router.push(`/card/${newId}`);
    } catch (err) {
      setLoadingStep(null);
      setErrorMessage(
        err instanceof Error ? err.message : '提交失败，请检查网络后重试'
      );
    }
  };

  const isBusy = Boolean(loadingStep);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-between px-5 py-8">
      <div>
        {/* 顶部绘本标题区 */}
        <header className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blush/80 px-3.5 py-1 text-xs font-bold text-cocoa shadow-sm">
            <span>🐑</span>
            <span>沙巴卫理公会翠华园主恩堂</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-cocoa">
            咩有散场，爱不打烊
          </h1>
          <p className="text-sm font-medium text-cocoa-light">
            【主的小羊】2026届毕业生欢送会 · 专属身份证生成
          </p>
        </header>

        {/* 主卡片 */}
        <section className="mt-6 rounded-[2rem] border-2 border-white bg-cream-soft/95 p-6 shadow-card backdrop-blur-sm">
          {/* 1. 顶部圆形照片上传区 */}
          <div className="flex flex-col items-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleSelectPhoto}
              disabled={isBusy}
              className="hidden"
            />

            <button
              type="button"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex h-40 w-40 items-center justify-center rounded-full border-4 border-dashed border-blush-deep bg-cream transition-all hover:border-meadow active:scale-95 shadow-inner overflow-visible"
            >
              {/* 外层装饰小羊耳 */}
              <span className="pointer-events-none absolute -left-3 top-10 h-6 w-8 -rotate-12 rounded-full border-2 border-cream-warm bg-white shadow-sm" />
              <span className="pointer-events-none absolute -right-3 top-10 h-6 w-8 rotate-12 rounded-full border-2 border-cream-warm bg-white shadow-sm" />

              <div className="h-full w-full overflow-hidden rounded-full">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="已选个人照片预览"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center px-4 text-center text-cocoa-light">
                    <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-blush/70 text-cocoa transition-transform group-hover:scale-110">
                      <Camera className="h-6 w-6" />
                    </div>
                    <span className="text-sm font-bold text-cocoa">
                      点击上传小羊美照
                    </span>
                    <span className="mt-0.5 text-[11px] text-cocoa-light">
                      支持直接自拍或相册选图
                    </span>
                  </div>
                )}
              </div>

              {/* 右下角相机角标 */}
              <span className="absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-meadow text-white shadow-md">
                <Camera className="h-5 w-5" />
              </span>
            </button>

            {previewUrl && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => fileInputRef.current?.click()}
                className="mt-2.5 text-xs font-semibold text-meadow-deep underline underline-offset-4"
              >
                更换照片
              </button>
            )}
          </div>

          {/* 错误提示条 */}
          {errorMessage && (
            <div className="mt-5 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 流程切换：默认姓名查询 vs 未匹配时的补充资料表单 */}
          {!showRegisterForm ? (
            <form onSubmit={handleLookupAndGenerate} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="participant-name-input"
                  className="mb-2 block text-sm font-bold text-cocoa"
                >
                  你的姓名 (Name)
                </label>
                <input
                  id="participant-name-input"
                  type="text"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  disabled={isBusy}
                  placeholder="请输入中文姓名或英文姓名"
                  className="w-full rounded-2xl border-2 border-cream-warm bg-white px-4 py-3.5 text-base font-semibold text-cocoa placeholder:font-normal placeholder:text-cocoa-light/60 focus:border-meadow focus:outline-none focus:ring-4 focus:ring-meadow/15"
                />
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-meadow px-6 py-4 text-base font-extrabold text-white shadow-md transition-all hover:bg-meadow-deep active:scale-[0.98] disabled:opacity-65"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>{loadingStep}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    <span>生成我的小羊身份证 (Generate)</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleRegisterAndGenerate}
              className="mt-6 space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              <div className="rounded-2xl bg-blush-soft border border-blush px-4 py-3 text-xs leading-relaxed text-cocoa">
                <div className="flex items-center gap-1.5 font-extrabold text-cocoa">
                  <UserPlus className="h-4 w-4 text-meadow-deep" />
                  <span>欢迎新小羊！请补充一下你的羊群资料：</span>
                </div>
                <p className="mt-0.5 text-cocoa-light">
                  照片已为你保留，无需重新选择～
                </p>
              </div>

              {/* 中文姓名（必填） */}
              <div>
                <label className="mb-1.5 block text-sm font-bold text-cocoa">
                  中文姓名 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nameCn}
                  onChange={(e) => setNameCn(e.target.value)}
                  disabled={isBusy}
                  placeholder="例如：林恩惠"
                  className="w-full rounded-2xl border-2 border-cream-warm bg-white px-4 py-3 text-base font-semibold text-cocoa placeholder:font-normal placeholder:text-cocoa-light/60 focus:border-meadow focus:outline-none"
                />
              </div>

              {/* 英文姓名（选填） */}
              <div>
                <label className="mb-1.5 block text-sm font-bold text-cocoa">
                  英文姓名{' '}
                  <span className="text-xs font-normal text-cocoa-light">
                    （选填 Optional）
                  </span>
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  disabled={isBusy}
                  placeholder="例如：Grace Lim"
                  className="w-full rounded-2xl border-2 border-cream-warm bg-white px-4 py-3 text-base font-semibold text-cocoa placeholder:font-normal placeholder:text-cocoa-light/60 focus:border-meadow focus:outline-none"
                />
              </div>

              {/* 所属小组（必选胶囊按钮：001 / 003 / 005） */}
              <div>
                <label className="mb-2 block text-sm font-bold text-cocoa">
                  所属小组 (Cell Group) <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {CELL_GROUPS.map((group) => {
                    const active = cellGroup === group;
                    return (
                      <button
                        key={group}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setCellGroup(group)}
                        className={`flex items-center justify-center gap-1.5 rounded-full py-3 text-sm font-extrabold transition-all ${
                          active
                            ? 'bg-meadow text-white shadow-md scale-[1.02]'
                            : 'border-2 border-cream-warm bg-white text-cocoa hover:border-meadow/50'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-4 w-4" />}
                        <span>{group} 组</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 毕业年份与学期（每年两个 SEM，2027 SEM 1 为毕业生） */}
              <div>
                <label className="mb-2 block text-sm font-bold text-cocoa">
                  毕业年份 (Graduate Year) <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-5 gap-2.5">
                  <select
                    value={gradYearNum}
                    disabled={isBusy}
                    onChange={(e) =>
                      setGradYearNum(parseInt(e.target.value, 10) || 2027)
                    }
                    className="col-span-2 rounded-2xl border-2 border-cream-warm bg-white px-3 py-3 text-base font-extrabold text-cocoa focus:border-meadow focus:outline-none"
                  >
                    {YEAR_CHOICES.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>

                  <div className="col-span-3 grid grid-cols-2 gap-2">
                    {SEM_CHOICES.map((sem) => {
                      const active = gradSem === sem;
                      return (
                        <button
                          key={sem}
                          type="button"
                          disabled={isBusy}
                          onClick={() => setGradSem(sem)}
                          className={`flex items-center justify-center gap-1 rounded-full py-3 text-xs font-extrabold transition-all ${
                            active
                              ? 'bg-meadow text-white shadow-md scale-[1.02]'
                              : 'border-2 border-cream-warm bg-white text-cocoa hover:border-meadow/50'
                          }`}
                        >
                          {active && <CheckCircle2 className="h-3.5 w-3.5" />}
                          <span>{sem}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="mt-2 rounded-xl bg-cream px-3 py-1.5 text-xs font-semibold text-cocoa-light">
                  当前选择：
                  <span className="font-extrabold text-cocoa">
                    {graduationSemesterValue}
                  </span>{' '}
                  ·{' '}
                  {isGraduateByYear(graduationSemesterValue)
                    ? '🎓 本届毕业生（生成毕业生身份证）'
                    : '🐑 参与者（生成普通身份证）'}
                </p>
              </div>

              <div className="pt-2 space-y-2.5">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-meadow px-6 py-4 text-base font-extrabold text-white shadow-md transition-all hover:bg-meadow-deep active:scale-[0.98] disabled:opacity-65"
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>{loadingStep}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-5 w-5" />
                      <span>确认提交并生成身份证</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setShowRegisterForm(false);
                    setErrorMessage(null);
                  }}
                  className="w-full py-2 text-xs font-semibold text-cocoa-light hover:text-cocoa"
                >
                  返回重新输入姓名查询
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* 页脚 */}
      <footer className="mt-8 text-center text-xs text-cocoa-light/80 space-y-1">
        <p>🌿 “我是好牧人，我认识我的羊，我的羊也认识我。”</p>
        <p className="text-[11px]">2026届毕业生欢送会 · 主的小羊</p>
      </footer>
    </main>
  );
}
