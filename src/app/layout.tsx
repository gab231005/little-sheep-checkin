import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '【主的小羊】咩有散场，爱不打烊 · 2026届毕业生欢送会',
  description:
    '沙巴卫理公会翠华园主恩堂 · 2026届毕业生欢送会签到与小羊身份证生成系统',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#FAF7F2',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="storybook-bg min-h-screen antialiased selection:bg-blush selection:text-cocoa">
        {children}
      </body>
    </html>
  );
}
