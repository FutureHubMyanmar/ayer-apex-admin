import type { Metadata } from "next";
import { PmsShowcase } from "./pms-showcase";

const title = "Sky Haven PMS | Property & Hospitality Management";
const description = "Explore Sky Haven’s property management platform, connected customer and service apps, shared workflows and supported integrations.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: "Sky Haven PMS",
    type: "website",
    images: ["/pms/hero-property-team.webp"],
  },
};

export default function PmsPage() {
  return <PmsShowcase />;
}
