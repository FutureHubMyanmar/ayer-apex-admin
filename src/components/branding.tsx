"use client";

import Image, { type ImageProps } from "next/image";
import { setExportBranding } from "@/lib/client/export-brand";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { publicBranding } from "@/lib/branding";
import { api } from "@/lib/client/api";

const defaults = publicBranding(null);
const Branding = createContext(defaults);
export const useBranding = () => useContext(Branding);
export const useCompanyLogo = () => useBranding().logoUrl !== defaults.logoUrl;

export function BrandImage({ fallback, ...props }: Omit<ImageProps, "src"> & { fallback?: string }) {
  const brand = useBranding();
  const src = brand.logoUrl === defaults.logoUrl && fallback ? fallback : brand.logoUrl;
  return <Image {...props} src={src} unoptimized alt={props.alt} />;
}

export function BrandName() { return <>{useBranding().companyName}</>; }

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { data = defaults } = useQuery({
    queryKey: ["branding"],
    queryFn: () => api<typeof defaults>("/api/branding"),
    refetchOnWindowFocus: "always",
  });
  useEffect(() => {
    setExportBranding(data);
    if (data.companyName !== defaults.companyName) document.title = data.companyName;
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (favicon) { favicon.removeAttribute("type"); favicon.href = data.logoUrl; }
    const style = document.documentElement.style;
    style.setProperty("--ayer-accent", data.primaryColor);
    if (data.fontFamily !== "Default") {
      style.setProperty("--ayer-ui-font", '"' + data.fontFamily + '", "Noto Sans Myanmar Variable", "Myanmar Text", sans-serif');
    }
    return () => {
      style.removeProperty("--ayer-accent");
      style.removeProperty("--ayer-ui-font");
    };
  }, [data]);
  return <Branding.Provider value={data}>{children}</Branding.Provider>;
}
