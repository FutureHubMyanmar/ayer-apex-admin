import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "AYA Pay · Test checkout",
  description: "Ayer Apex payment simulator. No funds are transferred.",
};

export const viewport: Viewport = { themeColor: "#A20C34" };

export default function PaymentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
