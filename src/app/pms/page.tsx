import type { Metadata } from "next";
import { PmsShowcase } from "./pms-showcase";

const title = "Ayer Apex PMS | Property & Hospitality Management";
const description = "Explore Ayer Apex’s property management platform, connected customer and service apps, shared workflows and supported integrations.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: "Ayer Apex PMS",
    type: "website",
    images: ["/pms/hero-property-team.webp"],
  },
};

export default function PmsPage() {
  return <PmsShowcase />;
}
