"use client";

import { Loader, MantineProvider, Modal, createTheme, localStorageColorSchemeManager } from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useThemeStore } from "@/lib/theme-store";
import { COLOR_SCHEME_STORAGE_KEY, DEFAULT_COLOR_SCHEME } from "@/lib/color-scheme";
import { useEffect, useState } from "react";
import { useModalDrag } from "./use-modal-drag";
import dialogStyles from "./dialogs.module.css";

const colorSchemeManager = localStorageColorSchemeManager({ key: COLOR_SCHEME_STORAGE_KEY });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useModalDrag();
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

  const theme = createTheme({
    primaryColor: mounted ? primaryColor : "blue",
    components: {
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
