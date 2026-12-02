import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          DEFAULT: '#FAF7F2',
          soft: '#FFFDF9',
          warm: '#F3ECE1',
        },
        blush: {
          DEFAULT: '#F6D6D6',
          soft: '#FBEBEB',
          deep: '#E8B4B4',
        },
        meadow: {
          DEFAULT: '#88B06A',
          soft: '#EBF3E4',
          deep: '#6F9652',
        },
        cocoa: {
          DEFAULT: '#4A3728',
          light: '#7A6250',
          dark: '#3B2818',
        },
      },
      keyframes: {
        'sheep-bounce': {
          '0%, 100%': { transform: 'scale(1) translateY(0) rotate(0deg)' },
          '25%': { transform: 'scale(1.08, 0.93) translateY(-8px) rotate(-3deg)' },
          '50%': { transform: 'scale(0.95, 1.06) translateY(-14px) rotate(3deg)' },
          '75%': { transform: 'scale(1.03, 0.98) translateY(-4px) rotate(-1deg)' },
        },
        'pop-bubble': {
          '0%': { opacity: '0', transform: 'scale(0.5) translateY(8px)' },
          '20%': { opacity: '1', transform: 'scale(1.1) translateY(-4px)' },
          '80%': { opacity: '1', transform: 'scale(1) translateY(-8px)' },
          '100%': { opacity: '0', transform: 'scale(0.9) translateY(-16px)' },
        },
        'gentle-float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-5px)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.95)', opacity: '0.75' },
          '70%': { transform: 'scale(1.35)', opacity: '0' },
          '100%': { transform: 'scale(1.35)', opacity: '0' },
        },
      },
      animation: {
        'sheep-bounce': 'sheep-bounce 0.65s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'pop-bubble': 'pop-bubble 1.2s ease-out forwards',
        'gentle-float': 'gentle-float 3.5s ease-in-out infinite',
        'pulse-ring': 'pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      boxShadow: {
        storybook: '0 10px 30px -8px rgba(74, 55, 40, 0.12), 0 4px 10px -4px rgba(74, 55, 40, 0.06)',
        card: '0 14px 36px -10px rgba(74, 55, 40, 0.15)',
      },
    },
  },
  plugins: [],
};

export default config;
