'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import { CardLayoutConfig, DEFAULT_CARD_LAYOUT } from '@/config/cardLayout';
import { generateIdCardDataUrl } from '@/lib/generateIdCard';
import { isParticipantGraduate, Participant } from '@/types/participant';

interface CardDebugPanelProps {
  participant: Participant;
  layout: CardLayoutConfig;
  onChange: (next: CardLayoutConfig) => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
}

function SliderRow({
  label,
  value,
  min = 0,
  max = 1,
  step = 0.001,
  onChange,
}: SliderRowProps) {
  return (
    <label className="flex flex-col gap-1 text-xs text-cocoa">
      <div className="flex items-center justify-between font-medium">
        <span>{label}</span>
        <span className="font-mono text-cocoa-light">{value.toFixed(3)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-2 w-full cursor-pointer accent-meadow"
      />
    </label>
  );
}

/**
 * `/card/[id]?debug=true` 可折叠坐标可视化微调面板（支持实时切换预览毕业生版与普通人版模板）
 */
export default function CardDebugPanel({
  participant,
  layout,
  onChange,
}: CardDebugPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [showGuides, setShowGuides] = useState(true);
  const [previewRole, setPreviewRole] = useState<
    'auto' | 'graduate' | 'regular'
  >('auto');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const mockParticipant: Participant =
          previewRole === 'graduate'
            ? {
                ...participant,
                is_graduate: true,
                graduation_year: '2027 SEM 1',
              }
            : previewRole === 'regular'
              ? {
                  ...participant,
                  is_graduate: false,
                  graduation_year: isParticipantGraduate(participant)
                    ? '2028 SEM 1'
                    : participant.graduation_year,
                }
              : participant;

        const url = await generateIdCardDataUrl(mockParticipant, {
          layout,
          showDebugGuides: showGuides,
        });
        if (!cancelled) {
          setPreviewUrl(url);
        }
      } catch {
        // 忽略调试预览渲染异常
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [participant, layout, showGuides, previewRole]);

  const handleCopyJson = async () => {
    const jsonText = JSON.stringify(layout, null, 2);
    await navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mt-8 w-full rounded-3xl border-2 border-meadow/40 bg-white/95 p-4 shadow-storybook">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between text-left"
      >
        <div className="flex items-center gap-2 font-bold text-cocoa">
          <Sliders className="h-5 w-5 text-meadow" />
          <span>身份证坐标微调模式 (Debug Mode)</span>
        </div>
        {expanded ? (
          <ChevronUp className="h-5 w-5 text-cocoa-light" />
        ) : (
          <ChevronDown className="h-5 w-5 text-cocoa-light" />
        )}
      </button>

      {expanded && (
        <div className="mt-4 space-y-5">
          {/* 快速切换预览两套模板底图 */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-cocoa">预览底图：</span>
            {(
              [
                { key: 'auto', label: '跟随当前资料' },
                { key: 'graduate', label: '🎓 毕业生版 (id-card-graduate.png)' },
                { key: 'regular', label: '🐑 普通人版 (id-card-regular.png)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPreviewRole(opt.key)}
                className={`rounded-full px-3 py-1 font-bold transition-colors ${
                  previewRole === opt.key
                    ? 'bg-meadow text-white'
                    : 'bg-cream text-cocoa hover:bg-blush/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* 实时合成预览 */}
          <div className="overflow-hidden rounded-2xl border border-cream-warm bg-cream p-2">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="身份证实时坐标预览"
                className="w-full rounded-xl shadow-sm"
              />
            ) : (
              <div className="flex aspect-[1296/816] items-center justify-center text-sm text-cocoa-light">
                正在生成实时预览...
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-cocoa cursor-pointer">
              <input
                type="checkbox"
                checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)}
                className="h-4 w-4 rounded accent-meadow"
              />
              显示红色对齐参考框线
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange(DEFAULT_CARD_LAYOUT)}
                className="inline-flex items-center gap-1 rounded-full border border-cocoa/20 px-3 py-1.5 text-xs font-semibold text-cocoa hover:bg-cream"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置默认
              </button>
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 rounded-full bg-meadow px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-meadow-deep"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    已复制 JSON！
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    复制 JSON 配置
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 1. 姓名调节 */}
          <div className="rounded-2xl bg-cream p-3.5 space-y-2.5">
            <h4 className="text-xs font-extrabold text-cocoa">
              1. 姓名 (name)
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <SliderRow
                label="X 起点"
                value={layout.name.x}
                onChange={(x) =>
                  onChange({ ...layout, name: { ...layout.name, x } })
                }
              />
              <SliderRow
                label="Y 基线"
                value={layout.name.y}
                onChange={(y) =>
                  onChange({ ...layout, name: { ...layout.name, y } })
                }
              />
              <SliderRow
                label="最大宽度 maxWidth"
                value={layout.name.maxWidth}
                max={0.7}
                onChange={(maxWidth) =>
                  onChange({ ...layout, name: { ...layout.name, maxWidth } })
                }
              />
              <SliderRow
                label="字号比例 fontSize"
                value={layout.name.fontSize}
                min={0.015}
                max={0.08}
                onChange={(fontSize) =>
                  onChange({ ...layout, name: { ...layout.name, fontSize } })
                }
              />
            </div>
          </div>

          {/* 2. 毕业年份调节 */}
          <div className="rounded-2xl bg-cream p-3.5 space-y-2.5">
            <h4 className="text-xs font-extrabold text-cocoa">
              2. 毕业年份 (graduationYear)
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <SliderRow
                label="X 起点"
                value={layout.graduationYear.x}
                onChange={(x) =>
                  onChange({
                    ...layout,
                    graduationYear: { ...layout.graduationYear, x },
                  })
                }
              />
              <SliderRow
                label="Y 基线"
                value={layout.graduationYear.y}
                onChange={(y) =>
                  onChange({
                    ...layout,
                    graduationYear: { ...layout.graduationYear, y },
                  })
                }
              />
              <SliderRow
                label="最大宽度 maxWidth"
                value={layout.graduationYear.maxWidth}
                max={0.6}
                onChange={(maxWidth) =>
                  onChange({
                    ...layout,
                    graduationYear: { ...layout.graduationYear, maxWidth },
                  })
                }
              />
              <SliderRow
                label="字号比例 fontSize"
                value={layout.graduationYear.fontSize}
                min={0.015}
                max={0.08}
                onChange={(fontSize) =>
                  onChange({
                    ...layout,
                    graduationYear: { ...layout.graduationYear, fontSize },
                  })
                }
              />
            </div>
          </div>

          {/* 3. 小组号码调节 */}
          <div className="rounded-2xl bg-cream p-3.5 space-y-2.5">
            <h4 className="text-xs font-extrabold text-cocoa">
              3. 小组号码 (cellGroup)
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <SliderRow
                label="X 起点"
                value={layout.cellGroup.x}
                onChange={(x) =>
                  onChange({ ...layout, cellGroup: { ...layout.cellGroup, x } })
                }
              />
              <SliderRow
                label="Y 基线"
                value={layout.cellGroup.y}
                onChange={(y) =>
                  onChange({ ...layout, cellGroup: { ...layout.cellGroup, y } })
                }
              />
              <SliderRow
                label="最大宽度 maxWidth"
                value={layout.cellGroup.maxWidth}
                max={0.6}
                onChange={(maxWidth) =>
                  onChange({
                    ...layout,
                    cellGroup: { ...layout.cellGroup, maxWidth },
                  })
                }
              />
              <SliderRow
                label="字号比例 fontSize"
                value={layout.cellGroup.fontSize}
                min={0.015}
                max={0.08}
                onChange={(fontSize) =>
                  onChange({
                    ...layout,
                    cellGroup: { ...layout.cellGroup, fontSize },
                  })
                }
              />
            </div>
          </div>

          {/* 4. 照片区域调节 */}
          <div className="rounded-2xl bg-cream p-3.5 space-y-2.5">
            <h4 className="text-xs font-extrabold text-cocoa">
              4. 照片区域 (photo)
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <SliderRow
                label="X 起点"
                value={layout.photo.x}
                onChange={(x) =>
                  onChange({ ...layout, photo: { ...layout.photo, x } })
                }
              />
              <SliderRow
                label="Y 起点"
                value={layout.photo.y}
                onChange={(y) =>
                  onChange({ ...layout, photo: { ...layout.photo, y } })
                }
              />
              <SliderRow
                label="宽度 W"
                value={layout.photo.w}
                max={0.5}
                onChange={(w) =>
                  onChange({ ...layout, photo: { ...layout.photo, w } })
                }
              />
              <SliderRow
                label="高度 H"
                value={layout.photo.h}
                max={0.6}
                onChange={(h) =>
                  onChange({ ...layout, photo: { ...layout.photo, h } })
                }
              />
            </div>
          </div>

          {/* 5. 左下角二维码区域调节 */}
          <div className="rounded-2xl bg-cream p-3.5 space-y-2.5">
            <h4 className="text-xs font-extrabold text-cocoa">
              5. 左下角二维码区域 (qrCode)
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <SliderRow
                label="X 起点"
                value={layout.qrCode.x}
                max={0.25}
                onChange={(x) =>
                  onChange({ ...layout, qrCode: { ...layout.qrCode, x } })
                }
              />
              <SliderRow
                label="Y 起点"
                value={layout.qrCode.y}
                min={0.55}
                max={0.9}
                onChange={(y) =>
                  onChange({ ...layout, qrCode: { ...layout.qrCode, y } })
                }
              />
              <SliderRow
                label="宽度 W"
                value={layout.qrCode.w}
                min={0.08}
                max={0.25}
                onChange={(w) =>
                  onChange({ ...layout, qrCode: { ...layout.qrCode, w } })
                }
              />
              <SliderRow
                label="高度 H"
                value={layout.qrCode.h}
                min={0.08}
                max={0.3}
                onChange={(h) =>
                  onChange({ ...layout, qrCode: { ...layout.qrCode, h } })
                }
              />
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-cocoa-light">
            提示：复制 JSON 后可直接替换{' '}
            <code className="rounded bg-cream px-1.5 py-0.5 font-mono text-cocoa">
              src/config/cardLayout.ts
            </code>{' '}
            中的 <code className="font-mono">DEFAULT_CARD_LAYOUT</code>。
          </p>
        </div>
      )}
    </div>
  );
}
