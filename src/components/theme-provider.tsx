"use client";

import {
  Button,
  Loader,
  MantineProvider,
  Modal,
  Notification,
  createTheme,
  defaultVariantColorsResolver,
  localStorageColorSchemeManager,
} from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import { IconBell } from "@tabler/icons-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { COLOR_SCHEME_STORAGE_KEY, DEFAULT_COLOR_SCHEME } from "@/lib/color-scheme";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { useModalDrag } from "./use-modal-drag";
import { BrandingProvider, useBranding } from "./branding";
import dialogStyles from "./dialogs.module.css";

const colorSchemeManager = localStorageColorSchemeManager({ key: COLOR_SCHEME_STORAGE_KEY });
const primaryButtonColors = new Set(["apex", "blue", "#014f86", "#b0163f", "#ce214b", "var(--ayer-accent)"]);
const notificationTheme = Notification.extend({
  defaultProps: {
    color: "var(--ayer-accent)",
    icon: <IconBell size={18} aria-hidden="true" />,
    withCloseButton: true,
    closeButtonProps: { "aria-label": "Dismiss notification" },
  },
  styles: {
    root: { borderRadius: 10, boxShadow: "0 6px 24px rgba(0, 0, 0, 0.16)" },
    title: { fontWeight: 700, overflowWrap: "anywhere" },
    description: { overflowWrap: "anywhere" },
  },
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrandingProvider>
        <ApplicationTheme>{children}</ApplicationTheme>
      </BrandingProvider>
    </QueryClientProvider>
  );
}

function ApplicationTheme({ children }: { children: React.ReactNode }) {
  useModalDrag();
  const pathname = usePathname();
  const { primaryColor } = useBranding();
  const tint = (target: number, fraction: number) =>
    "#" +
    [1, 3, 5]
      .map((start) => {
        const channel = parseInt(primaryColor.slice(start, start + 2), 16);
        return Math.round(channel + (target - channel) * fraction)
          .toString(16)
          .padStart(2, "0");
      })
      .join("");
  const dashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const theme = createTheme({
    fontFamily: "var(--ayer-ui-font)",
    fontFamilyMonospace: "var(--ayer-code-font)",
    headings: {
      fontFamily: "var(--ayer-ui-font)",
      sizes: { h1: { fontWeight: "600" } },
    },
    primaryColor: "apex",
    variantColorResolver: input => defaultVariantColorsResolver(
      input.color === "#b0163f" || input.color === "#ce214b" ? {...input,color:"apex"} : input
    ),
    primaryShade: 6,
    colors: {
      apex: [
        tint(255, 0.94),
        tint(255, 0.86),
        tint(255, 0.7),
        tint(255, 0.52),
        tint(255, 0.34),
        tint(255, 0.16),
        primaryColor,
        tint(0, 0.16),
        tint(0, 0.31),
        tint(0, 0.46),
      ],
    },
    components: {
      Notification: notificationTheme,
      Button: Button.extend({
        classNames: (_, { variant = "filled", color }) => {
          const primary =
            variant === "gradient" ||
            (variant === "filled" && (!color || primaryButtonColors.has(color.toLowerCase())));
          return primary && (dashboard || pathname === "/login" || pathname === "/register")
            ? { root: "ayer-primary" }
            : {};
        },
      }),
      Loader: Loader.extend({ defaultProps: { color: "var(--ayer-accent)" } }),
      // Status badges show their whole label ("COMPLETED", not "COMPLE…"); the column grows instead
      Badge: {
        styles: {
          root: { maxWidth: "none", overflow: "visible", flexShrink: 0 },
          label: { overflow: "visible", textOverflow: "clip" },
        },
      },
      // Column headers stay on one line where possible and don't squeeze sort icons
      Table: { styles: { th: { verticalAlign: "middle" } } },
      Modal: Modal.extend({
        defaultProps: { centered: true },
        classNames: {
          header: dialogStyles.header,
          title: dialogStyles.title,
          close: dialogStyles.close,
          body: dialogStyles.body,
        },
      }),
    },
  });

  return (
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
  );
}
