import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Footer, Header } from "@/components/shell";
import { getSession } from "@/lib/auth/session";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://glasswall.ugesh-official13.workers.dev";
const DESCRIPTION = "A grievance prototype where only the citizen can say a complaint is resolved. An AI audit reads every closure and the public sees the gap. All cases are synthetic.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Glass Wall. Closed is not resolved.", template: "%s | Glass Wall" },
  description: DESCRIPTION,
  openGraph: { title: "Glass Wall. Closed is not resolved.", description: DESCRIPTION, type: "website", locale: "en_IN", siteName: "Glass Wall", images: [{ url: "/photo/share.jpg", width: 1200, height: 630, alt: "A wall of glass panes in front of a city. Some are clear, some are frosted." }] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#142b49", colorScheme: "light" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  return (
    <html lang="en">
      <head><link rel="preload" href="/fonts/public-sans.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <Header session={session} />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
