import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "FuturePay",
  description: "FuturePay demo payment portal",
};

export const viewport: Viewport = { themeColor: "#C70C1A" };

export default function FuturePayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
