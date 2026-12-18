'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import SheepAvatar from '@/components/SheepAvatar';
import { getSheepSoundById } from '@/config/sheepSounds';
import { assignBalancedSheepSound } from '@/lib/sheepAssignment';
import {
  playSheepSound,
  stopSheepSound,
  unlockAudioPlayback,
} from '@/lib/sheepAudio';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  applyAdvancedConstraint,
  buildHdVideoConstraints,
  clampZoom,
  DEFAULT_SCAN_ZOOM,
  detectCameraFeatures,
  downscaleImageFile,
  readTrackCapabilities,
  ZoomCapability,
} from '@/lib/cameraControls';
import {
  formatGraduationSemester,
  isGraduateByYear,
  ParsedQrPayload,
  parseQrPayload,
  Participant,
} from '@/types/participant';

interface WelcomeState {
  participant: Participant;
  alreadyCheckedIn: boolean;
}

export default function UsherPage() {
  const scannerRef = useRef<import('html5-qrcode').Html5Qrcode | null>(null);
  // 独立的照片识别实例（html5-qrcode 在摄像头扫描进行中不允许同一实例 scanFile）
  const fileScannerRef = useRef<import('html5-qrcode').Html5Qrcode | null>(
    null
  );
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const scanLockedRef = useRef<boolean>(false);

  // 摄像头高级能力（变焦 / 手电筒）
  const [zoomCap, setZoomCap] = useState<ZoomCapability | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [scanningPhoto, setScanningPhoto] = useState(false);

  // 扫码与音频启动状态
  const [hasStarted, setHasStarted] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanStatusHint, setScanStatusHint] = useState<string | null>(null);

  // 签到人数统计
  const [checkedInCount, setCheckedInCount] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);

  // 手动姓名搜索签到状态
  const [showManualSearch, setShowManualSearch] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Participant[]>([]);
  const [searching, setSearching] = useState(false);

  // 迎宾全屏弹窗状态
  const [welcomeData, setWelcomeData] = useState<WelcomeState | null>(null);
  const [avatarBouncing, setAvatarBouncing] = useState(false);
  const [bubbleKey, setBubbleKey] = useState(0);

  /**
   * 刷新顶部签到统计
   */
  const refreshStats = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('participants')
        .select('is_checked_in');

      if (!error && data) {
        setTotalCount(data.length);
        setCheckedInCount(data.filter((r) => r.is_checked_in).length);
      }
    } catch {
      // 忽略统计网络波动
    }
  }, []);

  useEffect(() => {
    refreshStats();

    if (!isSupabaseConfigured()) return;

    // 订阅实时变更，多台招待设备同时扫码时自动同步签到人数
    const supabase = getSupabase();
    const channel = supabase
      .channel('usher-checkin-stats')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'participants' },
        () => {
          refreshStats();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refreshStats]);

  // 组件卸载时安全关闭摄像头并停止音频
  useEffect(() => {
    return () => {
      stopSheepSound();
      try {
        fileScannerRef.current?.clear();
      } catch {
        // ignore
      }
      const instance = scannerRef.current;
      if (instance) {
        instance
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              instance.clear();
            } catch {
              // ignore
            }
          });
      }
    };
  }, []);

  const triggerBounceAndSound = useCallback(async (soundId: string) => {
    setAvatarBouncing(false);
    requestAnimationFrame(() => {
      setAvatarBouncing(true);
      setBubbleKey((k) => k + 1);
    });
    setTimeout(() => setAvatarBouncing(false), 750);

    await playSheepSound(soundId);
  }, []);

  /**
   * 核心签到与迎宾弹窗逻辑（兼容完整 UUID、新短码 `S:<8位前缀>` 与手动搜索）
   */
  const processCheckInByTarget = useCallback(
    async (target: ParsedQrPayload) => {
      if (!isSupabaseConfigured()) {
        setScanStatusHint('系统尚未配置 Supabase 环境变量，无法查询名单');
        scanLockedRef.current = false;
        return;
      }

      try {
        setScanStatusHint('正在识别小羊身份...');
        const supabase = getSupabase();

        let matchedRecord: Participant | null = null;
        if (target.type === 'uuid') {
          const { data, error } = await supabase
            .from('participants')
            .select('*')
            .eq('id', target.id)
            .single();
          if (!error && data) {
            matchedRecord = data as Participant;
          }
        } else {
          // 新短码 `S:<8位前缀>`：通过 UUID 精确范围查询直接命中主键索引，无需修改数据库表结构
          const minUuid = `${target.prefix}-0000-0000-0000-000000000000`;
          const maxUuid = `${target.prefix}-ffff-ffff-ffff-ffffffffffff`;
          const { data, error } = await supabase
            .from('participants')
            .select('*')
            .gte('id', minUuid)
            .lte('id', maxUuid)
            .limit(1);
          if (!error && data && data.length > 0) {
            matchedRecord = data[0] as Participant;
          }
        }

        if (!matchedRecord) {
          setScanStatusHint('未找到该二维码对应的小羊记录，请核对后重试');
          setTimeout(() => {
            scanLockedRef.current = false;
            setScanStatusHint(null);
          }, 2000);
          return;
        }

        const record = matchedRecord;
        const wasAlreadyCheckedIn = Boolean(record.is_checked_in);
        const nowIso = new Date().toISOString();

        let soundId = record.sheep_sound?.trim() || '';
        if (!soundId) {
          soundId = await assignBalancedSheepSound();
        }

        // 更新签到状态与时间
        const { data: updated, error: updateErr } = await supabase
          .from('participants')
          .update({
            is_checked_in: true,
            checked_in_at: nowIso,
            sheep_sound: soundId,
          })
          .eq('id', record.id)
          .select('*')
          .single();

        const finalParticipant: Participant =
          !updateErr && updated
            ? (updated as Participant)
            : {
                ...record,
                is_checked_in: true,
                checked_in_at: nowIso,
                sheep_sound: soundId,
              };

        // 暂停摄像头画面防止后台重复解码
        try {
          if (scannerRef.current?.getState() === 2) {
            scannerRef.current.pause(true);
          }
        } catch {
          // 忽略 pause 状态异常
        }

        setScanStatusHint(null);
        setShowManualSearch(false);
        setWelcomeData({
          participant: finalParticipant,
          alreadyCheckedIn: wasAlreadyCheckedIn,
        });

        // 立即自动播放专属羊叫声并更新人数统计
        refreshStats();
        await triggerBounceAndSound(finalParticipant.sheep_sound);
      } catch (err) {
        setScanStatusHint(
          err instanceof Error ? err.message : '签到发生异常，请重试'
        );
        scanLockedRef.current = false;
      }
    },
    [refreshStats, triggerBounceAndSound]
  );

  /**
   * 摄像头启动后：检测并应用连续对焦、默认 2x 变焦、手电筒能力
   */
  const configureCameraFeatures = useCallback(async () => {
    const scanner = scannerRef.current;
    const features = detectCameraFeatures(readTrackCapabilities(scanner));

    // 1. 连续自动对焦（仅在设备声明支持时才应用，避免不支持的机型报错）
    if (features.continuousFocus) {
      await applyAdvancedConstraint(scanner, { focusMode: 'continuous' });
    }

    // 2. 变焦：默认放大到 2.0x（不超过设备上限）
    if (features.zoom) {
      const target = clampZoom(DEFAULT_SCAN_ZOOM, features.zoom);
      const ok = await applyAdvancedConstraint(scanner, { zoom: target });
      setZoomCap(features.zoom);
      setZoomLevel(ok ? target : features.zoom.min);
    } else {
      setZoomCap(null);
    }

    // 3. 手电筒
    setTorchSupported(features.torch);
    setTorchOn(false);
  }, []);

  const handleZoomChange = useCallback(
    async (value: number) => {
      if (!zoomCap) return;
      const target = clampZoom(value, zoomCap);
      setZoomLevel(target);
      await applyAdvancedConstraint(scannerRef.current, { zoom: target });
    },
    [zoomCap]
  );

  const handleToggleTorch = useCallback(async () => {
    const next = !torchOn;
    const ok = await applyAdvancedConstraint(scannerRef.current, {
      torch: next,
    });
    if (ok) {
      setTorchOn(next);
    } else {
      setScanStatusHint('当前设备暂不支持开启手电筒');
      setTimeout(() => setScanStatusHint(null), 2000);
    }
  }, [torchOn]);

  /**
   * 兜底方案：调用手机系统相机拍摄高清微距照片后直接解码
   */
  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // 允许重复选择同一张照片
    e.target.value = '';
    if (!file || scanningPhoto) return;

    // 照片识别期间也解锁一次音频，确保识别成功后可自动播放羊叫声
    await unlockAudioPlayback();

    setScanningPhoto(true);
    setScanStatusHint('正在识别照片中的二维码...');

    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
        'html5-qrcode'
      );
      if (!fileScannerRef.current) {
        fileScannerRef.current = new Html5Qrcode('usher-qr-file-reader', {
          verbose: false,
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        });
      }
      const fileScanner = fileScannerRef.current;

      // 先用原图（保留小码细节）识别，失败后再用缩小版本重试
      const candidates: File[] = [file];
      const scaled1600 = await downscaleImageFile(file, 1600);
      if (scaled1600) candidates.push(scaled1600);
      const scaled1000 = await downscaleImageFile(file, 1000);
      if (scaled1000) candidates.push(scaled1000);

      let decodedText: string | null = null;
      for (const candidate of candidates) {
        try {
          decodedText = await fileScanner.scanFile(candidate, false);
          if (decodedText) break;
        } catch {
          // 继续尝试下一张
        }
      }

      if (!decodedText) {
        setScanStatusHint(
          '照片中没有识别到二维码，请靠近一点、保持对焦清晰后重拍'
        );
        setTimeout(() => setScanStatusHint(null), 3000);
        return;
      }

      const parsed = parseQrPayload(decodedText);
      if (!parsed) {
        setScanStatusHint('这不是有效的小羊身份证二维码');
        setTimeout(() => setScanStatusHint(null), 3000);
        return;
      }

      scanLockedRef.current = true;
      await processCheckInByTarget(parsed);
    } catch (err) {
      setScanStatusHint(
        err instanceof Error ? `照片识别失败：${err.message}` : '照片识别失败，请重试'
      );
    } finally {
      setScanningPhoto(false);
    }
  };

  /**
   * 点击“开始扫码迎宾”：
   * 同时解锁手机/平板浏览器音频 Autoplay 权限 + 启动后置摄像头
   */
  const handleStartUsherScanner = async () => {
    setCameraError(null);
    setStartingCamera(true);

    // 1. 必须在点击事件的同一用户手势中立即解锁音频！
    await unlockAudioPlayback();

    setHasStarted(true);

    // 重置上一次会话的摄像头能力状态
    setZoomCap(null);
    setZoomLevel(1);
    setTorchSupported(false);
    setTorchOn(false);

    // 等待 #usher-qr-reader DOM 挂载
    setTimeout(async () => {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          'html5-qrcode'
        );

        if (scannerRef.current) {
          try {
            await scannerRef.current.stop();
            scannerRef.current.clear();
          } catch {
            // ignore
          }
        }

        // 只识别 QR Code + 启用原生 BarcodeDetector（Android Chrome 等系统级识别，小码/模糊码容错更高）
        const qrScanner = new Html5Qrcode('usher-qr-reader', {
          verbose: false,
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        });
        scannerRef.current = qrScanner;

        const onScanSuccess = (decodedText: string) => {
          if (scanLockedRef.current) return;

          const parsed = parseQrPayload(decodedText);
          if (!parsed) {
            setScanStatusHint('这不是有效的小羊身份证二维码');
            return;
          }

          scanLockedRef.current = true;
          void processCheckInByTarget(parsed);
        };

        // 居中正方形聚焦框：占画面短边 65%
        const squareQrBox = (viewW: number, viewH: number) => {
          const side = Math.max(120, Math.floor(Math.min(viewW, viewH) * 0.65));
          return { width: side, height: side };
        };

        const buildScanConfig = (constraints?: MediaTrackConstraints) => ({
          fps: 20,
          qrbox: squareQrBox,
          disableFlip: false,
          ...(constraints ? { videoConstraints: constraints } : {}),
        });

        // 依次尝试：后置高清 → 后置普通 → 前置/默认摄像头（笔记本）
        const attempts: Array<() => Promise<null>> = [
          () =>
            qrScanner.start(
              { facingMode: 'environment' },
              buildScanConfig(buildHdVideoConstraints('environment')),
              onScanSuccess,
              () => {}
            ),
          () =>
            qrScanner.start(
              { facingMode: 'environment' },
              buildScanConfig(),
              onScanSuccess,
              () => {}
            ),
          () =>
            qrScanner.start(
              { facingMode: 'user' },
              buildScanConfig(buildHdVideoConstraints('user')),
              onScanSuccess,
              () => {}
            ),
        ];

        let lastError: unknown = null;
        let started = false;
        for (const attempt of attempts) {
          try {
            await attempt();
            started = true;
            break;
          } catch (attemptErr) {
            lastError = attemptErr;
          }
        }
        if (!started) {
          throw lastError instanceof Error
            ? lastError
            : new Error(String(lastError ?? '未知相机错误'));
        }

        await configureCameraFeatures();
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? `无法启动摄像头：${err.message}（请检查浏览器相机权限，或使用上方“手动搜索签到”）`
            : '无法启动摄像头，请确认已在 HTTPS 环境下授权相机权限，或使用手动搜索签到。'
        );
      } finally {
        setStartingCamera(false);
      }
    }, 80);
  };

  /**
   * 点击“继续扫描下一位”：停止当前羊叫声、关闭迎宾弹窗并恢复摄像头扫码
   */
  const handleContinueNextScan = () => {
    stopSheepSound();
    setWelcomeData(null);
    scanLockedRef.current = false;

    try {
      if (scannerRef.current?.getState() === 3) {
        scannerRef.current.resume();
      }
    } catch {
      // ignore
    }
  };

  /**
   * 备用方案：手动输入姓名搜索名单签到
   */
  const handleManualSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured()) return;

    const kw = manualQuery.trim().toLowerCase();
    if (!kw) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('participants')
        .select('*')
        .order('name_cn', { ascending: true });

      if (!error && data) {
        const list = (data as Participant[]).filter((p) => {
          const cn = (p.name_cn || '').toLowerCase();
          const en = (p.name_en || '').toLowerCase();
          return cn.includes(kw) || en.includes(kw);
        });
        setSearchResults(list);
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* 顶部实时状态栏 */}
      <header className="sticky top-0 z-30 border-b border-cream-warm bg-cream-soft/95 px-4 py-3.5 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blush text-xl shadow-sm">
              🐑
            </span>
            <div>
              <h1 className="text-sm font-extrabold text-cocoa sm:text-base">
                【主的小羊】招待员迎宾台
              </h1>
              <div className="flex items-center gap-1.5 text-xs font-bold text-meadow-deep">
                <Users className="h-3.5 w-3.5" />
                <span>
                  已签到：{checkedInCount} / {totalCount} 人
                </span>
                <button
                  type="button"
                  onClick={refreshStats}
                  title="刷新人数"
                  className="ml-1 rounded-full p-0.5 text-cocoa-light hover:bg-cream-warm hover:text-cocoa"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await unlockAudioPlayback();
              setShowManualSearch((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-meadow/40 bg-white px-4 py-2 text-xs font-extrabold text-cocoa shadow-sm transition-colors hover:bg-meadow-soft"
          >
            <Search className="h-4 w-4 text-meadow-deep" />
            <span>手动搜索签到</span>
          </button>
        </div>

        {/* 可展开手动搜索面板（扫码失败备用方案） */}
        {showManualSearch && (
          <div className="mx-auto mt-3 max-w-2xl rounded-2xl border border-cream-warm bg-white p-4 shadow-storybook">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-extrabold text-cocoa">
                🔍 备用签到：输入中文名或英文名查找小羊
              </span>
              <button
                type="button"
                onClick={() => setShowManualSearch(false)}
                className="text-cocoa-light hover:text-cocoa"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleManualSearch} className="flex gap-2">
              <input
                type="text"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder="输入姓名关键字..."
                className="flex-1 rounded-xl border-2 border-cream-warm bg-cream/50 px-3.5 py-2.5 text-sm font-semibold text-cocoa focus:border-meadow focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching}
                className="rounded-xl bg-meadow px-4 py-2.5 text-sm font-extrabold text-white hover:bg-meadow-deep disabled:opacity-60"
              >
                {searching ? '查找中...' : '搜索'}
              </button>
            </form>

            {searchResults.length > 0 && (
              <ul className="mt-3 max-h-60 divide-y divide-cream-warm overflow-y-auto">
                {searchResults.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between py-2.5 gap-2"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-cocoa">
                        {item.name_cn}{' '}
                        {item.name_en && (
                          <span className="font-medium text-cocoa-light">
                            ({item.name_en})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-cocoa-light">
                        {item.cell_group} 组 ·{' '}
                        {formatGraduationSemester(item.graduation_year)}
                        {item.is_checked_in && (
                          <span className="ml-2 font-bold text-meadow-deep">
                            ✓ 已签到
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        scanLockedRef.current = true;
                        void processCheckInByTarget({
                          type: 'uuid',
                          id: item.id,
                        });
                      }}
                      className="shrink-0 rounded-full bg-blush px-3.5 py-1.5 text-xs font-extrabold text-cocoa hover:bg-blush-deep"
                    >
                      签到迎宾
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {manualQuery.trim() && !searching && searchResults.length === 0 && (
              <p className="mt-2.5 text-xs text-cocoa-light">
                暂未搜到匹配名单，可点击“搜索”重试或请参与者先在入口页生成身份证。
              </p>
            )}
          </div>
        )}
      </header>

      {/* 主体区域 */}
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 py-8">
        {/* 拍照识别：隐藏的系统相机入口 + 独立解码容器 */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handlePhotoSelected}
          className="hidden"
        />
        <div id="usher-qr-file-reader" className="hidden" aria-hidden="true" />
        {!hasStarted ? (
          /* 启动屏：点击同时解锁音频与打开后置摄像头 */
          <div className="w-full rounded-[2.2rem] border-2 border-white bg-cream-soft/95 p-8 text-center shadow-card">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-blush/80 text-5xl shadow-inner animate-gentle-float">
              🐑
            </div>
            <h2 className="mt-5 text-2xl font-extrabold text-cocoa">
              咩有散场，爱不打烊
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-cocoa-light">
              点击下方按钮将开启后置摄像头并激活迎宾羊叫声，
              <br />
              扫描毕业生的二维码或小羊身份证即可自动迎宾！
            </p>

            <button
              type="button"
              onClick={handleStartUsherScanner}
              className="mt-7 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-meadow px-6 py-4.5 py-4 text-lg font-extrabold text-white shadow-lg transition-all hover:bg-meadow-deep active:scale-[0.98]"
            >
              <Camera className="h-6 w-6" />
              <span>开始扫码迎宾</span>
            </button>

            <p className="mt-3 text-xs text-cocoa-light">
              🔊 请确保手机或 iPad 未开启静音模式并调大媒体音量
            </p>
          </div>
        ) : (
          /* 实时摄像头扫码卡片 */
          <div className="w-full rounded-[2.2rem] border-2 border-white bg-cream-soft/95 p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-cocoa">
                <span className="h-2.5 w-2.5 rounded-full bg-meadow animate-ping" />
                正在扫码迎宾中...
              </span>
              <span className="text-xs font-medium text-cocoa-light">
                对准小羊专属二维码
              </span>
            </div>

            <div className="relative overflow-hidden rounded-2xl border-4 border-blush bg-cocoa-dark/90 min-h-[280px] flex items-center justify-center">
              <div id="usher-qr-reader" className="w-full" />

              {/* 画面右上角：当前倍率 + 手电筒快捷开关 */}
              {!startingCamera && (zoomCap || torchSupported) && (
                <div className="absolute right-2 top-2 z-10 flex items-center gap-2">
                  {zoomCap && (
                    <span className="rounded-full bg-black/55 px-2.5 py-1 text-xs font-extrabold text-white">
                      {zoomLevel.toFixed(1)}x
                    </span>
                  )}
                  {torchSupported && (
                    <button
                      type="button"
                      onClick={handleToggleTorch}
                      aria-label={torchOn ? '关闭手电筒' : '开启手电筒'}
                      className={`flex h-10 w-10 items-center justify-center rounded-full border-2 shadow-md transition-colors ${
                        torchOn
                          ? 'border-amber-200 bg-amber-300 text-cocoa-dark'
                          : 'border-white/60 bg-black/55 text-white'
                      }`}
                    >
                      {torchOn ? (
                        <Flashlight className="h-5 w-5" />
                      ) : (
                        <FlashlightOff className="h-5 w-5" />
                      )}
                    </button>
                  )}
                </div>
              )}

              {startingCamera && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-cream/90 text-cocoa">
                  <Loader2 className="h-8 w-8 animate-spin text-meadow" />
                  <span className="mt-2 text-xs font-bold">
                    正在开启后置高清摄像头...
                  </span>
                </div>
              )}
            </div>

            {/* 变焦控制：快捷倍率 + 精细滑块 */}
            {!startingCamera && zoomCap && (
              <div className="mt-3 rounded-2xl bg-white/90 p-3 shadow-sm">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-cocoa">
                  <span className="inline-flex items-center gap-1">
                    <ZoomIn className="h-4 w-4 text-meadow-deep" />
                    放大扫小码（手机距离二维码约 15~20cm）
                  </span>
                  <span className="text-cocoa-light">
                    最高 {zoomCap.max.toFixed(1)}x
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((preset) => {
                    const available =
                      preset >= zoomCap.min - 0.01 &&
                      preset <= zoomCap.max + 0.01;
                    const active =
                      available &&
                      Math.abs(zoomLevel - clampZoom(preset, zoomCap)) < 0.05;
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={!available}
                        onClick={() => handleZoomChange(preset)}
                        className={`rounded-full py-2.5 text-base font-black transition-all ${
                          active
                            ? 'bg-meadow text-white shadow-md scale-[1.03]'
                            : available
                              ? 'border-2 border-cream-warm bg-white text-cocoa hover:border-meadow/50'
                              : 'border-2 border-dashed border-cream-warm bg-cream/60 text-cocoa-light/50'
                        }`}
                      >
                        {preset}x
                      </button>
                    );
                  })}
                </div>

                <input
                  type="range"
                  min={zoomCap.min}
                  max={zoomCap.max}
                  step={zoomCap.step}
                  value={zoomLevel}
                  onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                  aria-label="摄像头变焦倍率"
                  className="mt-3 h-2 w-full cursor-pointer accent-meadow"
                />
              </div>
            )}

            {!startingCamera && !zoomCap && !cameraError && (
              <p className="mt-3 rounded-xl bg-cream px-3 py-2 text-center text-[11px] font-semibold text-cocoa-light">
                此设备浏览器不支持摄像头变焦，扫不出小码时请使用下方“拍照识别”
              </p>
            )}

            {/* 100% 兜底：系统相机拍照识别 */}
            <button
              type="button"
              disabled={scanningPhoto}
              onClick={() => photoInputRef.current?.click()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-blush-deep/60 bg-blush/70 px-5 py-3.5 text-sm font-extrabold text-cocoa shadow-sm transition-all hover:bg-blush active:scale-[0.98] disabled:opacity-60"
            >
              {scanningPhoto ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>正在识别照片...</span>
                </>
              ) : (
                <>
                  <ImagePlus className="h-5 w-5" />
                  <span>扫不出？拍照识别</span>
                </>
              )}
            </button>

            {scanStatusHint && (
              <div className="mt-3 rounded-xl bg-blush/70 px-4 py-2.5 text-center text-xs font-bold text-cocoa">
                {scanStatusHint}
              </div>
            )}

            {cameraError && (
              <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                <div className="flex items-start gap-2 font-semibold">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{cameraError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleStartUsherScanner}
                  className="self-start rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white"
                >
                  重新尝试开启相机
                </button>
              </div>
            )}

            <p className="mt-4 text-center text-xs text-cocoa-light">
              支持直接扫描参与者手机页面二维码，或下载后的 PNG 小羊身份证左下角二维码
            </p>
          </div>
        )}
      </main>

      {/* 全屏喜庆迎宾弹窗（Welcome Overlay） */}
      {welcomeData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-dark/75 p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative flex w-full max-w-lg flex-col items-center overflow-hidden rounded-[2.5rem] border-4 border-white bg-gradient-to-b from-blush-soft via-cream-soft to-meadow-soft px-6 py-8 text-center shadow-2xl">
            {/* 顶部礼花装饰 */}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blush px-4 py-1 text-xs font-extrabold text-cocoa shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-meadow-deep" />
              <span>咩有散场，爱不打烊 · 2026届欢送会</span>
            </div>

            {/* 标题 */}
            <h2 className="mt-3 text-2xl font-black tracking-tight text-cocoa sm:text-3xl">
              欢迎回家，主的小羊！
            </h2>

            {/* 若之前已扫过码，温和展示“已签到过”提示徽章 */}
            {welcomeData.alreadyCheckedIn ? (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100/90 px-3 py-0.5 text-xs font-extrabold text-amber-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                已签到过
              </span>
            ) : (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-meadow/20 px-3 py-0.5 text-xs font-extrabold text-meadow-deep">
                <CheckCircle2 className="h-3.5 w-3.5" />
                签到成功！
              </span>
            )}

            {/* 大尺寸圆形个人照片（带羊角装饰与欢呼 Q 弹动效） */}
            <div className="mt-4">
              <SheepAvatar
                photoUrl={welcomeData.participant.photo_url}
                name={welcomeData.participant.name_cn}
                size="xl"
                showSpeakerBadge
                isBouncing={avatarBouncing}
                bubbleKey={bubbleKey}
                onClick={() =>
                  triggerBounceAndSound(welcomeData.participant.sheep_sound)
                }
              />
            </div>

            {/* 醒目展示：中文名 + 英文名 */}
            <div className="mt-3">
              <h3 className="text-3xl font-black text-cocoa">
                {welcomeData.participant.name_cn}
              </h3>
              {welcomeData.participant.name_en?.trim() && (
                <p className="mt-0.5 text-lg font-bold text-cocoa-light">
                  {welcomeData.participant.name_en.trim()}
                </p>
              )}
            </div>

            {/* 完整信息标签组 */}
            <div className="mt-5 grid w-full grid-cols-2 gap-2.5 text-left">
              <div className="rounded-2xl bg-white/90 px-3.5 py-2.5 shadow-sm">
                <span className="block text-[11px] font-semibold text-cocoa-light">
                  小组 (Cell Group)
                </span>
                <span className="font-mono text-sm font-extrabold text-cocoa">
                  {welcomeData.participant.cell_group}
                </span>
              </div>

              <div className="rounded-2xl bg-white/90 px-3.5 py-2.5 shadow-sm">
                <span className="block text-[11px] font-semibold text-cocoa-light">
                  毕业年份 (Graduate Year)
                </span>
                <span className="text-sm font-extrabold text-cocoa">
                  {formatGraduationSemester(
                    welcomeData.participant.graduation_year
                  )}
                </span>
              </div>

              <div className="rounded-2xl bg-white/90 px-3.5 py-2.5 shadow-sm">
                <span className="block text-[11px] font-semibold text-cocoa-light">
                  身份 (Identity)
                </span>
                <span className="text-xs font-extrabold text-cocoa">
                  {isGraduateByYear(welcomeData.participant.graduation_year)
                    ? '🎓 本届毕业生'
                    : '🐑 耶稣的小羊（参与者）'}
                </span>
              </div>

              <div className="rounded-2xl bg-blush/65 px-3.5 py-2.5 shadow-sm">
                <span className="block text-[11px] font-semibold text-cocoa-light">
                  专属羊叫声分组
                </span>
                <span className="text-xs font-extrabold text-cocoa">
                  {getSheepSoundById(welcomeData.participant.sheep_sound).label}
                </span>
              </div>
            </div>

            {/* 底部两个操作按钮 */}
            <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() =>
                  triggerBounceAndSound(welcomeData.participant.sheep_sound)
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-blush-deep/60 bg-white px-5 py-3.5 text-sm font-extrabold text-cocoa shadow-sm transition-all hover:bg-blush active:scale-[0.98]"
              >
                <Volume2 className="h-4 w-4 text-meadow-deep" />
                <span>再听一次羊叫声 🔊</span>
              </button>

              <button
                type="button"
                onClick={handleContinueNextScan}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-meadow px-5 py-3.5 text-base font-extrabold text-white shadow-md transition-all hover:bg-meadow-deep active:scale-[0.98]"
              >
                <span>继续扫描下一位</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
