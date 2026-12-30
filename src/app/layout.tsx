import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-myanmar";
import "@fontsource-variable/reddit-mono";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@mantine/notifications/styles.css";
import "./globals.css";
import { ColorSchemeScript } from "@mantine/core";
import { ThemeProvider } from "@/components/theme-provider";
import { COLOR_SCHEME_STORAGE_KEY, DEFAULT_COLOR_SCHEME } from "@/lib/color-scheme";
import NextTopLoader from "nextjs-toploader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ayer Apex Smart Solution",
  description: "An integrated platform for property, resident, smart-room and hospitality management, connecting management teams, customers and service workers.",
  metadataBase: new URL("https://skyhaven.futurehubmyanmar.com"),
  openGraph: {
    title: "Ayer Apex Smart Solution",
    description: "Connected property and hospitality operations, customer services, service teams and supported smart-room integrations.",
    siteName: "Ayer Apex Smart Solution",
    type: "website",
  },
  icons: {
    icon: [
      { url: "/ayar-apex-emblem.svg", type: "image/svg+xml" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ColorSchemeScript
          defaultColorScheme={DEFAULT_COLOR_SCHEME}
          localStorageKey={COLOR_SCHEME_STORAGE_KEY}
        />
      </head>
      <body suppressHydrationWarning>
        <NextTopLoader
          color="var(--navigation-progress, var(--ayer-accent))"
          initialPosition={0.08} 
          crawlSpeed={200} 
          height={4} 
          crawl={true} 
          showSpinner={false} 
          easing="ease" 
          speed={200} 
          shadow="0 0 10px var(--navigation-progress, var(--ayer-accent)), 0 0 5px var(--navigation-progress, var(--ayer-accent))"
        />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
