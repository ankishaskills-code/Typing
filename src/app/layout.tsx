import type { Metadata, Viewport } from "next";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { ServiceWorker } from "@/components/ServiceWorker";
import { VisitorCounter } from "@/components/VisitorCounter";

export const metadata: Metadata = {
  title: { default: "TypeMaster Pro – Typing Tutor", template: "%s · TypeMaster Pro" },
  description: "Professional typing tutor for English, Hindi Mangal (InScript) and Kruti Dev.",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#2547ea", width: "device-width", initialScale: 1 };

// Applies the saved theme before first paint (no flash).
const themeScript = `try{var t=localStorage.getItem('tt-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans">
        <ToastProvider>{children}</ToastProvider>
        <VisitorCounter />
        <ServiceWorker />
      </body>
    </html>
  );
}
