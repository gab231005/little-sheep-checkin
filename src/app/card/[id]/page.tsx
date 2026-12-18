'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Download,
  Loader2,
  Music,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import CardDebugPanel from '@/components/CardDebugPanel';
import SheepAvatar from '@/components/SheepAvatar';
import { CardLayoutConfig, DEFAULT_CARD_LAYOUT } from '@/config/cardLayout';
import { getSheepSoundById } from '@/config/sheepSounds';
import { generateIdCardDataUrl } from '@/lib/generateIdCard';
import { assignBalancedSheepSound } from '@/lib/sheepAssignment';
import { playSheepSound, stopSheepSound } from '@/lib/sheepAudio';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  formatGraduationSemester,
  formatQrPayload,
  isGraduateByYear,
  Participant,
} from '@/types/participant';

// 内置演示数据（访问 /card/demo 或 /card/demo?debug=true 可免数据库直接调坐标与体验音效）
const DEMO_PARTICIPANT: Participant = {
  id: '00000000-0000-4000-8000-000000002026',
  name_cn: '林恩惠',
  name_en: 'Grace Lim',
  cell_group: '001',
  graduation_year: '2027 SEM 1',
  photo_url: null,
  sheep_sound: 'sheep_1',
  is_checked_in: false,
  checked_in_at: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

function CardDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const participantId = params?.id || '';
  const isDebugMode = searchParams.get('debug') === 'true';

  const [participant, setParticipant] = useState<Participant | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 互动动画与音效状态
  const [isBouncing, setIsBouncing] = useState(false);
  const [bubbleKey, setBubbleKey] = useState(0);

  // 下载与预览弹窗状态
  const [downloading, setDownloading] = useState(false);
  const [previewModalUrl, setPreviewModalUrl] = useState<string | null>(null);

  // Debug 坐标配置状态
  const [cardLayout, setCardLayout] =
    useState<CardLayoutConfig>(DEFAULT_CARD_LAYOUT);

  const fetchParticipantData = useCallback(async (): Promise<Participant | null> => {
    if (!participantId) return null;

    if (participantId === 'demo') {
      return DEMO_PARTICIPANT;
    }

    if (!isSupabaseConfigured()) {
      throw new Error(
        '尚未配置 Supabase 环境变量（NEXT_PUBLIC_SUPABASE_URL / ANON_KEY）。如需离线预览排版，可访问 /card/demo?debug=true'
      );
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('participants')
      .select('*')
      .eq('id', participantId)
      .single();

    if (error || !data) {
      throw new Error('找不到这位小羊的档案，请返回首页重新生成哦 🐑');
    }

    const record = data as Participant;

    // 若预导入记录尚未分配羊叫声，自动均衡补充并回写
    if (!record.sheep_sound?.trim()) {
      const assigned = await assignBalancedSheepSound();
      await supabase
        .from('participants')
        .update({ sheep_sound: assigned })
        .eq('id', record.id);
      record.sheep_sound = assigned;
    }

    return record;
  }, [participantId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);

    fetchParticipantData()
      .then((data) => {
        if (active) {
          setParticipant(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : '加载资料失败，请稍后重试'
          );
          setLoading(false);
        }
      });

    return () => {
      active = false;
      stopSheepSound();
    };
  }, [fetchParticipantData]);

  /**
   * 触发播放专属羊叫声 + Q 弹动画 + “咩~”文字气泡
   */
  const handlePlaySheepSound = async () => {
    if (!participant) return;

    setIsBouncing(false);
    requestAnimationFrame(() => {
      setIsBouncing(true);
      setBubbleKey((prev) => prev + 1);
    });

    setTimeout(() => {
      setIsBouncing(false);
    }, 700);

    await playSheepSound(participant.sheep_sound);
  };

  /**
   * 点击“下载身份证 (Download IC)”：
   * 1. 重新向 Supabase 拉取最新资料确保同步
   * 2. 调用 Canvas 合成高清 PNG
   * 3. 触发浏览器下载 `小羊身份证_${name_cn}.png`
   * 4. 同时弹出图片预览 Modal 兼容 iOS Safari / 微信 / WhatsApp 长按保存
   */
  const handleDownloadIdCard = async () => {
    if (!participant || downloading) return;

    try {
      setDownloading(true);
      const latest = (await fetchParticipantData()) ?? participant;
      setParticipant(latest);

      const pngDataUrl = await generateIdCardDataUrl(latest, {
        layout: cardLayout,
        showDebugGuides: false,
      });

      setPreviewModalUrl(pngDataUrl);

      // 触发浏览器自动下载
      const link = document.createElement('a');
      link.href = pngDataUrl;
      link.download = `小羊身份证_${latest.name_cn}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert(
        err instanceof Error
          ? `生成身份证失败：${err.message}`
          : '生成身份证失败，请重试'
      );
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-meadow" />
        <p className="mt-3 text-sm font-bold text-cocoa">
          正在唤醒你的专属小羊档案...
        </p>
      </main>
    );
  }

  if (errorMsg || !participant) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
        <div className="w-full rounded-3xl border-2 border-white bg-cream-soft p-8 shadow-card">
          <div className="text-5xl">🐑</div>
          <h2 className="mt-4 text-lg font-extrabold text-cocoa">
            哎呀，小羊迷路了
          </h2>
          <p className="mt-2 text-sm text-cocoa-light">
            {errorMsg || '未找到对应的参与者信息'}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-meadow px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-meadow-deep"
          >
            <ArrowLeft className="h-4 w-4" />
            返回首页生成身份证
          </Link>
        </div>
      </main>
    );
  }

  const soundInfo = getSheepSoundById(participant.sheep_sound);
  const qrValue = formatQrPayload(participant.id);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center px-5 py-7">
      {/* 顶部返回与活动抬头 */}
      <div className="flex w-full items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-cocoa shadow-sm hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回
        </Link>
        <span className="rounded-full bg-blush/80 px-3 py-1 text-xs font-bold text-cocoa">
          咩有散场，爱不打烊
        </span>
      </div>

      {/* 核心小羊专属通行证卡片 */}
      <section className="mt-4 flex w-full flex-col items-center rounded-[2.2rem] border-2 border-white bg-cream-soft/95 px-6 py-7 shadow-card">
        {/* 1. 顶部：小羊造型圆形头像 + 羊叫声互动 */}
        <p className="mb-1 text-xs font-bold text-meadow-deep">
          👇 点击小羊头像听听你的专属叫声
        </p>

        <SheepAvatar
          photoUrl={participant.photo_url}
          name={participant.name_cn}
          size="lg"
          showSpeakerBadge
          isBouncing={isBouncing}
          bubbleKey={bubbleKey}
          onClick={handlePlaySheepSound}
        />

        {/* 姓名与小组编号展示 */}
        <div className="mt-3 text-center">
          <h1 className="text-2xl font-extrabold text-cocoa">
            {participant.name_cn}
          </h1>
          {participant.name_en?.trim() && (
            <p className="mt-0.5 text-sm font-semibold text-cocoa-light">
              {participant.name_en.trim()}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-full bg-blush/70 px-3.5 py-1 text-xs font-bold text-cocoa">
              {isGraduateByYear(participant.graduation_year)
                ? '🎓 毕业生'
                : '🐑 参与者'}{' '}
              · {formatGraduationSemester(participant.graduation_year)}
            </span>
            <span className="rounded-full bg-cream-warm px-3.5 py-1 text-xs font-bold text-cocoa">
              小组：{participant.cell_group}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-meadow-soft px-3 py-1 text-xs font-bold text-meadow-deep">
              <Music className="h-3 w-3" />
              {soundInfo.label}
            </span>
          </div>
        </div>

        {/* 2. 中部：招待员现场扫描用专属二维码 */}
        <div className="mt-6 flex flex-col items-center">
          <div className="rounded-3xl border-2 border-cream-warm bg-white p-4 shadow-storybook">
            <QRCodeSVG
              value={qrValue}
              size={200}
              level="M"
              fgColor="#1F140C"
              bgColor="#FFFFFF"
              includeMargin={true}
            />
          </div>
          <p className="mt-2.5 text-xs font-medium text-cocoa-light">
            入场时请向招待员出示此二维码签到 🌿
          </p>
        </div>

        {/* 3. 底部：操作按钮组 */}
        <div className="mt-6 w-full space-y-3">
          {/* 主按钮：下载身份证 */}
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadIdCard}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-meadow px-6 py-4 text-base font-extrabold text-white shadow-md transition-all hover:bg-meadow-deep active:scale-[0.98] disabled:opacity-70"
          >
            {downloading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>正在合成高清小羊身份证...</span>
              </>
            ) : (
              <>
                <Download className="h-5 w-5" />
                <span>下载身份证 (Download IC)</span>
              </>
            )}
          </button>

          {/* 副按钮：播放我的羊叫声 */}
          <button
            type="button"
            onClick={handlePlaySheepSound}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-blush-deep/60 bg-blush/65 px-6 py-3.5 text-sm font-extrabold text-cocoa shadow-sm transition-all hover:bg-blush active:scale-[0.98]"
          >
            <Volume2 className="h-5 w-5 text-cocoa" />
            <span>播放我的羊叫声 (Sound)</span>
          </button>
        </div>
      </section>

      {/* 开发者福利：?debug=true 可视化坐标微调面板 */}
      {isDebugMode && (
        <CardDebugPanel
          participant={participant}
          layout={cardLayout}
          onChange={setCardLayout}
        />
      )}

      {/* 移动端兼容：身份证图片长按保存预览 Modal */}
      {previewModalUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-dark/70 p-4 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setPreviewModalUrl(null)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl bg-cream-soft p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3">
              <div className="flex items-center gap-1.5 text-base font-extrabold text-cocoa">
                <Sparkles className="h-5 w-5 text-meadow" />
                <span>你的小羊身份证已生成！</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalUrl(null)}
                aria-label="关闭预览"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-cream-warm text-cocoa hover:bg-blush"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border-2 border-cream-warm bg-white shadow-sm">
              <img
                src={previewModalUrl}
                alt={`${participant.name_cn} 的小羊身份证`}
                className="w-full h-auto block select-auto"
              />
            </div>

            <div className="mt-4 rounded-2xl bg-blush/70 px-4 py-3 text-center">
              <p className="text-xs font-extrabold text-cocoa">
                📱 若未自动保存，请长按上方图片保存到相册
              </p>
              <p className="mt-0.5 text-[11px] text-cocoa-light">
                兼容 iOS Safari / 微信 / WhatsApp 内置浏览器
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPreviewModalUrl(null)}
              className="mt-4 w-full rounded-2xl bg-meadow py-3 text-sm font-extrabold text-white shadow-sm hover:bg-meadow-deep"
            >
              太棒啦，我知道了
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default function CardPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6">
          <Loader2 className="h-10 w-10 animate-spin text-meadow" />
        </main>
      }
    >
      <CardDetailContent />
    </Suspense>
  );
}
