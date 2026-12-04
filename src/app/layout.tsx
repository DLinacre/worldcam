import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'WorldCam — Free 3D Global Webcam Explorer',
  description:
    'Explore 7,800+ verified public, scientific, and open-government live webcams across 22 countries and all 7 continents on an interactive 3D globe. 100% free, zero API keys, zero paywalls.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'WorldCam',
  },
  openGraph: {
    title: 'WorldCam — Free 3D Global Webcam Explorer',
    description:
      '7,800+ verified open-data & public-domain live webcams on an interactive 3D globe. Free forever, zero subscriptions, zero API keys.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#050811',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="bg-globe-bg font-sans text-slate-100 antialiased">{children}</body>
    </html>
  );
}
