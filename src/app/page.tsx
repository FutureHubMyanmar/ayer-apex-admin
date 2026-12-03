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

// Register before the hero is parsed so hydration can reuse its first animation start time.
const heroIntroScript = `
  (() => {
    let firstStartTime;

    document.addEventListener("animationstart", (event) => {
      const layer = event.target;
      if (!(layer instanceof Element) || !layer.closest("[data-hero-intro]")) return;

      const animation = layer.getAnimations?.().find((item) => item.animationName === event.animationName);
      if (typeof animation?.startTime !== "number") return;

      firstStartTime ??= animation.startTime;
      if (animation.startTime !== firstStartTime) animation.startTime = firstStartTime;
    });
  })();
`;

export default function HomePage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: heroIntroScript }} />
      <CondoHome />
    </>
  );
}
