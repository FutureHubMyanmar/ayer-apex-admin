"use client";

import { Button, Loader, MantineProvider, Modal, createTheme, localStorageColorSchemeManager } from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useThemeStore } from "@/lib/theme-store";
import { COLOR_SCHEME_STORAGE_KEY, DEFAULT_COLOR_SCHEME } from "@/lib/color-scheme";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useModalDrag } from "./use-modal-drag";
import dialogStyles from "./dialogs.module.css";

const colorSchemeManager = localStorageColorSchemeManager({ key: COLOR_SCHEME_STORAGE_KEY });
const primaryButtonColors = new Set(["apex", "blue", "#014f86", "#b0163f", "#ce214b", "var(--ayer-accent)"]);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useModalDrag();
  const pathname = usePathname();
  const useApexColors = pathname === "/dashboard" || pathname === "/dashboard/overview/billing"
    || pathname === "/dashboard/aquara" || pathname.startsWith("/dashboard/aquara/")
    || pathname === "/dashboard/billing" || pathname.startsWith("/dashboard/billing/")
    || pathname === "/dashboard/payments";
  const primaryColor = useThemeStore((state) => state.primaryColor);
  const [mounted, setMounted] = useState(false);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } },
      })
  );

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  const dashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const theme = createTheme({
    ...(dashboard && {
      fontFamily: "var(--ayer-ui-font)",
      fontFamilyMonospace: "var(--ayer-code-font)",
      headings: {
        fontFamily: "var(--ayer-ui-font)",
        sizes: { h1: { fontWeight: "600" } },
      },
    }),
    primaryColor: useApexColors ? "apex" : mounted ? primaryColor : "blue",
    ...(useApexColors && {
      primaryShade: 6,
      colors: {
        apex: ["#fff1f4", "#ffdee6", "#fbb5c7", "#f387a4", "#e75a80", "#cd305b", "#b0163f", "#941236", "#780e2c", "#5f0a21"],
      },
    }),
    components: {
      Button: Button.extend({
        classNames: (_, { variant = "filled", color }) => {
          const primary = variant === "gradient" || (variant === "filled" && (!color || primaryButtonColors.has(color.toLowerCase())));
          return primary && (dashboard || pathname === "/login" || pathname === "/register")
            ? { root: "ayer-primary" } : {};
        },
      }),
      Loader: Loader.extend({ defaultProps: { color: "var(--ayer-accent)" } }),
      // Status badges show their whole label ("COMPLETED", not "COMPLE…"); the column grows instead
      Badge: { styles: { root: { maxWidth: "none", overflow: "visible", flexShrink: 0 }, label: { overflow: "visible", textOverflow: "clip" } } },
      // Column headers stay on one line where possible and don't squeeze sort icons
      Table: { styles: { th: { verticalAlign: "middle" } } },
      Modal: Modal.extend({
        defaultProps: { centered: true },
        classNames: { header: dialogStyles.header, title: dialogStyles.title, close: dialogStyles.close, body: dialogStyles.body },
      }),
    },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <MantineProvider
        theme={theme}
        defaultColorScheme={DEFAULT_COLOR_SCHEME}
        colorSchemeManager={colorSchemeManager}
      >
        <ModalsProvider>
          <Notifications position="top-right" />
          {children}
        </ModalsProvider>
      </MantineProvider>
    </QueryClientProvider>
  );
}
