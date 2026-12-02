'use client';

import React from 'react';
import { Volume2 } from 'lucide-react';

interface SheepAvatarProps {
  photoUrl?: string | null;
  name?: string;
  size?: 'md' | 'lg' | 'xl';
  showSpeakerBadge?: boolean;
  isBouncing?: boolean;
  bubbleKey?: number;
  onClick?: () => void;
}

const SIZE_MAP = {
  md: {
    wrapper: 'w-36 h-36',
    inner: 'w-28 h-28',
    badge: 'w-9 h-9 right-1 top-1',
    icon: 'w-4 h-4',
  },
  lg: {
    wrapper: 'w-44 h-44',
    inner: 'w-34 h-34',
    badge: 'w-11 h-11 right-1.5 top-1.5',
    icon: 'w-5 h-5',
  },
  xl: {
    wrapper: 'w-52 h-52',
    inner: 'w-40 h-40',
    badge: 'w-12 h-12 right-2 top-2',
    icon: 'w-6 h-6',
  },
};

/**
 * 绘本风小羊造型圆形头像：
 * 外圈带蓬松羊毛花边 + 可爱弯弯羊角与粉色小羊耳 SVG 装饰
 */
export default function SheepAvatar({
  photoUrl,
  name = '小羊',
  size = 'lg',
  showSpeakerBadge = false,
  isBouncing = false,
  bubbleKey = 0,
  onClick,
}: SheepAvatarProps) {
  const styles = SIZE_MAP[size];

  return (
    <div className="relative inline-flex flex-col items-center select-none">
      {/* “咩~”弹出气泡 */}
      {bubbleKey > 0 && (
        <div
          key={bubbleKey}
          className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 z-30 animate-pop-bubble"
        >
          <div className="rounded-full bg-blush px-4 py-1 text-sm font-extrabold text-cocoa shadow-md border-2 border-white whitespace-nowrap">
            咩~ 🐑✨
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        aria-label={`播放 ${name} 的专属羊叫声`}
        className={`relative flex items-center justify-center ${styles.wrapper} ${
          onClick ? 'cursor-pointer active:scale-95 transition-transform' : 'cursor-default'
        } ${isBouncing ? 'animate-sheep-bounce' : ''}`}
      >
        {/* 羊角 + 羊耳朵 + 蓬松羊毛云朵花边 SVG */}
        <svg
          viewBox="0 0 220 220"
          className="absolute inset-0 w-full h-full drop-shadow-md pointer-events-none"
          aria-hidden="true"
        >
          {/* 左侧弯羊角 */}
          <path
            d="M 52 56 C 24 38, 12 66, 28 86 C 38 98, 54 90, 48 77 C 45 70, 36 72, 37 78"
            fill="#E6C79C"
            stroke="#8C6849"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 右侧弯羊角 */}
          <path
            d="M 168 56 C 196 38, 208 66, 192 86 C 182 98, 166 90, 172 77 C 175 70, 184 72, 183 78"
            fill="#E6C79C"
            stroke="#8C6849"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* 左小羊耳 */}
          <ellipse
            cx="30"
            cy="104"
            rx="18"
            ry="10"
            transform="rotate(-24 30 104)"
            fill="#FFFDF9"
            stroke="#D9C7B2"
            strokeWidth="3.5"
          />
          <ellipse
            cx="30"
            cy="105"
            rx="11"
            ry="5.5"
            transform="rotate(-24 30 105)"
            fill="#F6D6D6"
          />

          {/* 右小羊耳 */}
          <ellipse
            cx="190"
            cy="104"
            rx="18"
            ry="10"
            transform="rotate(24 190 104)"
            fill="#FFFDF9"
            stroke="#D9C7B2"
            strokeWidth="3.5"
          />
          <ellipse
            cx="190"
            cy="105"
            rx="11"
            ry="5.5"
            transform="rotate(24 190 105)"
            fill="#F6D6D6"
          />

          {/* 12 朵蓬松羊毛圆球组成的花边外圈 */}
          <g fill="#FFFDF9" stroke="#EADFD3" strokeWidth="3">
            <circle cx="110" cy="26" r="22" />
            <circle cx="152" cy="37" r="21" />
            <circle cx="183" cy="68" r="21" />
            <circle cx="194" cy="110" r="22" />
            <circle cx="183" cy="152" r="21" />
            <circle cx="152" cy="183" r="21" />
            <circle cx="110" cy="194" r="22" />
            <circle cx="68" cy="183" r="21" />
            <circle cx="37" cy="152" r="21" />
            <circle cx="26" cy="110" r="22" />
            <circle cx="37" cy="68" r="21" />
            <circle cx="68" cy="37" r="21" />
          </g>
          {/* 内部无缝羊毛底盘 */}
          <circle cx="110" cy="110" r="82" fill="#FFFDF9" />
          {/* 顶部一撮软萌羊毛刘海 */}
          <path
            d="M 88 32 Q 98 18 110 28 Q 122 16 133 32"
            fill="#FFFDF9"
            stroke="#EADFD3"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>

        {/* 中心圆形个人头像 */}
        <div
          className="relative z-10 overflow-hidden rounded-full border-4 border-blush/80 bg-cream shadow-inner"
          style={{ width: '68%', height: '68%' }}
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-cream-warm text-cocoa-light">
              <span className="text-4xl">🐑</span>
              <span className="mt-1 text-xs font-medium">主的小羊</span>
            </div>
          )}
        </div>

        {/* 右上角呼吸波纹小喇叭图标 */}
        {showSpeakerBadge && (
          <span
            className={`absolute z-20 flex items-center justify-center rounded-full bg-meadow text-white shadow-md border-2 border-white ${styles.badge}`}
          >
            <span className="absolute inset-0 rounded-full bg-meadow animate-pulse-ring" />
            <Volume2 className={`relative z-10 ${styles.icon}`} />
          </span>
        )}
      </button>
    </div>
  );
}
