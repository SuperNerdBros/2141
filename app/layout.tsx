import type { Metadata, Viewport } from 'next';
import { BootScreen } from '@/components/templates/BootScreen';
import './globals.css';

export const metadata: Metadata = {
  title: '2141',
  description:
    "Retro arcade HTML5 canvas shoot 'em up with procedural levels, multi-orientation scrolling, power-ups, bosses, and low-latency touch controls.",
  openGraph: {
    title: '2141',
    description:
      "Retro arcade HTML5 canvas shoot 'em up with procedural levels, multi-orientation scrolling, power-ups, bosses, and low-latency touch controls.",
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '2141',
    description:
      "Retro arcade HTML5 canvas shoot 'em up with procedural levels, multi-orientation scrolling, power-ups, bosses, and low-latency touch controls.",
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#07090f',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=DM+Sans:wght@400;500;700&family=JetBrains+Mono:wght@500;700&family=Press+Start+2P&family=Silkscreen&display=swap"
        />
      </head>
      <body className="font-sans antialiased bg-[#07090f] text-slate-100" suppressHydrationWarning>
        <BootScreen />
        {children}
      </body>
    </html>
  );
}
