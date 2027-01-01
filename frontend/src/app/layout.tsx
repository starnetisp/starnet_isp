import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import Providers from "@/components/layout/Providers";
import FontAwesomeLoader from "@/components/layout/FontAwesomeLoader";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bengali = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-bengali", display: "swap" });

function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "StarNet Business OS",
    template: "%s | StarNet Business OS",
  },
  description: "Enterprise ISP Billing & Management System — Premium Business Solution for Internet Service Providers",
  keywords: ["ISP", "Billing", "Management", "Business", "Internet Service Provider"],
  authors: [{ name: "StarNet", url: "https://starnet.com" }],
  creator: "StarNet Enterprise",
  publisher: "StarNet Business",
  manifest: "/manifest.json",
  applicationName: "StarNet Business OS",
  appleWebApp: {
    capable: true,
    // "default" keeps the app below the iPhone clock and notch
    statusBarStyle: "default",
    title: "StarNet OS",
    startupImage: [{ url: "/icons/apple-touch-icon.png" }],
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  icons: {
    icon: [
      { url: "/icons/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
    shortcut: "/icons/favicon-32.png",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: getSiteUrl(),
    title: "StarNet Business OS",
    description: "Enterprise ISP Billing & Management System — Premium Business Solution",
    siteName: "StarNet",
    images: [
      {
        url: "/brand/starnet-og.png",
        width: 1200,
        height: 630,
        alt: "StarNet Business OS",
        type: "image/png",
      },
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: "StarNet Logo",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "StarNet Business OS",
    description: "Enterprise ISP Billing & Management System",
    images: ["/brand/starnet-og.png"],
    creator: "@starnet",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFCF5" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1220" },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className="">
      <head>
        {/* icons and manifest come from `metadata` above */}
        {/* Saved theme before the first paint, so dark mode never opens with a white flash */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=(JSON.parse(localStorage.getItem('starnet-store'))||{}).state;t=t&&t.theme;if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');if(localStorage.getItem('starnet_large_text')==='1')document.documentElement.classList.add('large-text')}catch(e){}` }} />
        {/* Capture beforeinstallprompt before React mounts — event fires only once */}
        <script dangerouslySetInnerHTML={{ __html: `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__pwaPrompt=e;});` }} />
      </head>
      <body className={`${inter.variable} ${bengali.variable} font-sans bg-brandGray dark:bg-darkBg min-h-screen`}>
        <Providers>{children}</Providers>
        {/* Load Font Awesome async — only solid subset (~20 KB gz vs 350 KB for all.min.css) */}
        <FontAwesomeLoader />
      </body>
    </html>
  );
}
