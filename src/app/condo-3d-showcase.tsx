"use client";

import { IconArrowBackUp, IconArrowRight, IconChevronLeft, IconChevronRight, IconPlayerPause, IconPlayerPlay, IconRotate, IconRotateClockwise } from "@tabler/icons-react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import type { BuildingViewCommand } from "@/components/three/public-building-view";
import { SceneBoundary } from "@/components/three/scene-boundary";
import { SectionHeading, type CondoCopy } from "./marketing-shared";
import styles from "./home.module.css";

const PublicBuildingView = lazy(() => import("@/components/three/public-building-view"));
const modelSource = "https://sketchfab.com/3d-models/low-rise-modern-condo-2-2aaa4c5fb7c24e829973ea4576db41ba";

export function Condo3DShowcase({ copy }: { copy: CondoCopy["showcase3D"] }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const topicsRef = useRef<HTMLElement>(null);
  const [showModel, setShowModel] = useState(false);
  const [topicsVisible, setTopicsVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState(0);
  const [command, setCommand] = useState<BuildingViewCommand | null>(null);
  const current = copy.slides[active];
  const autoplay = playing && topicsVisible;

  useEffect(() => {
    const viewport = viewportRef.current;
    const topics = topicsRef.current;
    if (!viewport || !topics) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    setPlaying(!motion.matches);

    function onMotionChange(event: MediaQueryListEvent) {
      if (event.matches) setPlaying(false);
    }

    function onVisibilityChange() {
      setTopicsVisible(inView && !document.hidden);
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === viewport && entry.isIntersecting) {
          setShowModel(true);
          observer.unobserve(viewport);
        }
        if (entry.target === topics) {
          inView = entry.isIntersecting;
          onVisibilityChange();
        }
      }
    });
    observer.observe(viewport);
    observer.observe(topics);
    motion.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      observer.disconnect();
      motion.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setTimeout(() => setActive((index) => (index + 1) % copy.slides.length), 6500);
    return () => window.clearTimeout(timer);
  }, [active, autoplay, copy.slides.length]);

  function selectTopic(direction: number) {
    setPlaying(false);
    setActive((index) => (index + direction + copy.slides.length) % copy.slides.length);
  }

  const loading = <span className={styles.showcaseStatus} role="status">{copy.loading}</span>;
  const fallback = <span className={styles.showcaseStatus} role="status">{copy.unavailable}</span>;

  return (
    <section id="showcase-3d" className={styles.lightSection} aria-labelledby="showcase-3d-title">
      <div className={styles.shell}>
        <SectionHeading id="showcase-3d-title" label={copy.heading} align="center" />
        <div className={styles.showcaseLayout} data-reveal>
          <figure className={styles.showcaseFigure}>
            <div className={styles.showcaseViewport} ref={viewportRef}>
              {showModel ? (
                <SceneBoundary fallback={fallback}>
                  <Suspense fallback={loading}>
                    <PublicBuildingView command={command} label={copy.model} loading={loading} fallback={fallback} />
                  </Suspense>
                </SceneBoundary>
              ) : loading}
            </div>
            <figcaption className={styles.showcaseCredit}>
              <a href={modelSource}>Low Rise Modern Condo 2</a> · aitortilla01 · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
            </figcaption>
          </figure>
          <div className={styles.showcaseTools}>
            <p>{copy.instructions}</p>
            <div className={styles.stepControls} role="group" aria-label={copy.controls}>
              <button type="button" aria-label={copy.left} onClick={() => setCommand({ action: "left" })}>
                <IconRotate aria-hidden="true" size={18} />
              </button>
              <button type="button" aria-label={copy.reset} onClick={() => setCommand({ action: "reset" })}>
                <IconArrowBackUp aria-hidden="true" size={18} />
              </button>
              <button type="button" aria-label={copy.right} onClick={() => setCommand({ action: "right" })}>
                <IconRotateClockwise aria-hidden="true" size={18} />
              </button>
            </div>
          </div>
          <aside
            className={styles.showcaseTopics}
            ref={topicsRef}
            aria-label={copy.topics}
            onFocus={(event) => {
              if (event.target.matches(":focus-visible") && !event.currentTarget.contains(event.relatedTarget)) setPlaying(false);
            }}
          >
            <div aria-live={autoplay ? "off" : "polite"} className={styles.showcaseStory}>
              <div key={active} className={styles.showcaseStoryContent}>
                <h3>{current.title}</h3>
                <p>{current.description}</p>
                {current.href && (
                  <a href={current.href} className={styles.showcaseLink}>
                    {current.link}<IconArrowRight aria-hidden="true" size={16} />
                  </a>
                )}
              </div>
            </div>
            <div className={styles.stepControls} role="group" aria-label={copy.topics}>
              <button type="button" aria-label={playing ? copy.pause : copy.play} onClick={() => setPlaying((value) => !value)}>
                {playing ? <IconPlayerPause aria-hidden="true" size={18} /> : <IconPlayerPlay aria-hidden="true" size={18} />}
              </button>
              <button type="button" aria-label={copy.previous} onClick={() => selectTopic(-1)}>
                <IconChevronLeft aria-hidden="true" size={18} />
              </button>
              <button type="button" aria-label={copy.next} onClick={() => selectTopic(1)}>
                <IconChevronRight aria-hidden="true" size={18} />
              </button>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
