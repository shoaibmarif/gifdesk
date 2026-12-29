import "#shared/ui/styles.css";
import "./theme.css";
import type { ReactNode } from "react";
import { Poppins } from "next/font/google";
import { GoogleTag, SiteLayout } from "#shared/ui";
import { PageLoader } from "../components/site/PageLoader";
import { site } from "../site.config";

// Downloaded at build time and served from this site (no request to Google at runtime).
// `subsets` only picks what is preloaded; the other alphabets still load when a page needs them.
const body = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-body", display: "swap" });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={body.variable}>
      <head>
        <GoogleTag gtmId={site.analytics?.gtmId} />
      </head>
      <body>
        <link rel="alternate" type="application/rss+xml" title={`${site.name} Blog`} href="/blog/rss.xml" />
        <PageLoader />
        <SiteLayout site={site}>{children}</SiteLayout>
      </body>
    </html>
  );
}
