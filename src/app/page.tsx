'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Loader2,
  Search,
  Sparkles,
  UserPlus,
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
  formatGraduationSemester,
  isGraduateByYear,
  Participant,
} from '@/types/participant';

const YEAR_CHOICES = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033];
const SEM_CHOICES = ['SEM 1', 'SEM 2'] as const;

type EntryStep = 'lookup' | 'upload_photo' | 'register';

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 当前流程步骤：Step 1 仅查名字 -> Step 2 补传照片（情况 B）或 完善资料（情况 C）
  const [step, setStep] = useState<EntryStep>('lookup');

  // Step 1：姓名查询
  const [searchName, setSearchName] = useState('');

  // 情况 B：匹配到已有记录但尚无照片
  const [matchedParticipant, setMatchedParticipant] =
    useState<Participant | null>(null);

  // 照片上传状态（仅在情况 B 与情况 C 显示）
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // 情况 C：新参与者完善资料表单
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
   * 返回 Step 1 重新输入名字
   */
  const handleBackToLookup = () => {
    setStep('lookup');
    setMatchedParticipant(null);
    setErrorMessage(null);
  };

  /**
   * Step 1：仅凭姓名查询 participants 表，按 A / B / C 三种情况分流
   */
  const handleLookupName = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isSupabaseConfigured()) {
      setErrorMessage(
        '系统尚未配置 Supabase 环境变量（NEXT_PUBLIC_SUPABASE_URL / ANON_KEY），请先配置 .env.local。'
      );
      return;
    }

    const trimmedName = searchName.trim();
    if (!trimmedName) {
      setErrorMessage('请输入你的中文姓名或英文姓名');
      return;
    }

    try {
      setLoadingStep('正在羊群名册中寻找你...');
      const matched = await findParticipantByName(trimmedName);

      if (matched) {
        const hasPhoto = Boolean(matched.photo_url?.trim());

        // 情况 A：匹配成功且已有照片 -> 补齐空缺羊叫声后直接跳转 /card/[id]
        if (hasPhoto) {
          if (!matched.sheep_sound?.trim()) {
            setLoadingStep('正在为你分配专属羊叫声...');
            const assignedSound = await assignBalancedSheepSound();
            const supabase = getSupabase();
            const { error: updateErr } = await supabase
              .from('participants')
              .update({ sheep_sound: assignedSound })
              .eq('id', matched.id);
            if (updateErr) {
              throw new Error(`更新资料失败：${updateErr.message}`);
            }
          }

          setLoadingStep('找到啦！正在打开你的小羊身份证...');
          router.push(`/card/${matched.id}`);
          return;
        }

        // 情况 B：匹配成功但还没有照片 -> 切换到“补传照片”视图
        setMatchedParticipant(matched);
        setStep('upload_photo');
        setLoadingStep(null);
        return;
      }

      // 情况 C：数据库未匹配到人 -> 自动预填中/英文名并切换到“完善资料”表单
      const hasChinese = /[\u4e00-\u9fff]/.test(trimmedName);
      const hasEnglish = /[a-zA-Z]/.test(trimmedName);

      if (hasChinese && !hasEnglish) {
        setNameCn(trimmedName);
        setNameEn('');
      } else if (hasEnglish && !hasChinese) {
        setNameCn('');
        setNameEn(trimmedName);
      } else {
        const cnExtracted = (
          trimmedName.match(/[\u4e00-\u9fff]+/g) || []
        ).join('');
        const enExtracted = (trimmedName.match(/[a-zA-Z\s]+/g) || [])
          .join(' ')
          .trim();
        setNameCn(cnExtracted);
        setNameEn(enExtracted);
      }

      setMatchedParticipant(null);
      setStep('register');
      setLoadingStep(null);
    } catch (err) {
      setLoadingStep(null);
      setErrorMessage(
        err instanceof Error ? err.message : '查询过程中发生未知错误，请重试'
      );
    }
  };

  /**
   * 情况 B：已有名单记录补传照片并生成身份证
   */
  const handleUploadPhotoForMatched = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!matchedParticipant) {
      handleBackToLookup();
      return;
    }

    if (!selectedFile) {
      setErrorMessage('请先点击上方圆圈拍照或选择一张美照哦 🐑');
      return;
    }

    try {
      setLoadingStep('正在压缩并上传小羊美照...');
      const compressed = await compressAvatarImage(selectedFile);
      const photoUrl = await uploadParticipantAvatar(
        matchedParticipant.id,
        compressed
      );

      let finalSheepSound = matchedParticipant.sheep_sound?.trim() || '';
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
        .eq('id', matchedParticipant.id);

      if (updateErr) {
        throw new Error(`更新照片失败：${updateErr.message}`);
      }

      router.push(`/card/${matchedParticipant.id}`);
    } catch (err) {
      setLoadingStep(null);
      setErrorMessage(
        err instanceof Error ? err.message : '上传失败，请检查网络后重试'
      );
    }
  };

  /**
   * 情况 C：新参与者上传照片 + 完善资料并生成身份证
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

  /**
   * 复用圆形照片上传组件（仅在情况 B 与情况 C 显示）
   */
  const renderPhotoUploader = () => (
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
  );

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
            【主的小羊】2026届毕业生欢送会 · 专属身份证
          </p>
        </header>

        {/* 主卡片 */}
        <section className="mt-6 rounded-[2rem] border-2 border-white bg-cream-soft/95 p-6 shadow-card backdrop-blur-sm">
          {/* 错误提示条 */}
          {errorMessage && (
            <div className="mb-5 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ================= Step 1：仅输入姓名查询 ================= */}
          {step === 'lookup' && (
            <form onSubmit={handleLookupName} className="space-y-6">
              {/* 顶部温馨小羊插画装饰（不显示照片上传） */}
              <div className="flex flex-col items-center pt-1 text-center">
                <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-gradient-to-b from-blush-soft to-cream shadow-storybook animate-gentle-float">
                  <span className="text-6xl" role="img" aria-label="小羊">
                    🐑
                  </span>
                  <span className="absolute -bottom-1 -right-1 rounded-full bg-meadow px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
                    咩~
                  </span>
                </div>
                <p className="mt-3 text-xs font-semibold text-cocoa-light">
                  输入你的名字即可找回已有身份证，或领取新身份证
                </p>
              </div>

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
                    <Search className="h-5 w-5" />
                    <span>查询 / 领取我的小羊身份证</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* ================= Step 2 情况 B：匹配成功但尚无照片（补传照片） ================= */}
          {step === 'upload_photo' && matchedParticipant && (
            <form
              onSubmit={handleUploadPhotoForMatched}
              className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              <div className="rounded-2xl border border-meadow/30 bg-meadow-soft/80 px-4 py-3.5 text-center">
                <p className="text-sm font-extrabold text-cocoa">
                  找到你啦，{matchedParticipant.name_cn}！
                </p>
                <p className="mt-1 text-xs font-medium text-cocoa-light">
                  上传一张美照即可领取你的专属小羊身份证
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-cocoa">
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5">
                    小组：{matchedParticipant.cell_group}
                  </span>
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5">
                    {formatGraduationSemester(
                      matchedParticipant.graduation_year
                    )}
                  </span>
                </div>
              </div>

              {renderPhotoUploader()}

              <div className="space-y-2.5">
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
                      <span>生成我的小羊身份证</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleBackToLookup}
                  className="flex w-full items-center justify-center gap-1 py-2 text-xs font-semibold text-cocoa-light hover:text-cocoa"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>返回重新输入名字</span>
                </button>
              </div>
            </form>
          )}

          {/* ================= Step 2 情况 C：未匹配到名单（上传照片 + 完善资料） ================= */}
          {step === 'register' && (
            <form
              onSubmit={handleRegisterAndGenerate}
              className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              <div className="rounded-2xl border border-blush bg-blush-soft px-4 py-3 text-xs leading-relaxed text-cocoa">
                <div className="flex items-center gap-1.5 font-extrabold text-cocoa">
                  <UserPlus className="h-4 w-4 text-meadow-deep" />
                  <span>欢迎新小羊！请上传美照并补充你的资料：</span>
                </div>
              </div>

              {/* 圆形照片上传区（必填） */}
              <div className="py-1">{renderPhotoUploader()}</div>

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
                  onClick={handleBackToLookup}
                  className="flex w-full items-center justify-center gap-1 py-2 text-xs font-semibold text-cocoa-light hover:text-cocoa"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>返回重新输入名字</span>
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
