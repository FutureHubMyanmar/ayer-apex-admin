import type { Metadata } from "next";
import { condoImages, condoName } from "@/lib/condo-home-content";
import { CondoHome } from "./condo-home";

const description = `Explore ${condoName}, sample floor plans and connected resident services.`;

export const metadata: Metadata = {
  title: condoName,
  description,
  openGraph: {
    title: condoName,
    description,
    siteName: condoName,
    type: "website",
    images: [condoImages.tower],
  },
};

export default function HomePage() {
  return <CondoHome />;
}
