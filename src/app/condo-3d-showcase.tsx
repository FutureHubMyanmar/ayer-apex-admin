"use client";

import { IconArrowBackUp, IconArrowRight, IconChevronLeft, IconChevronRight, IconMaximize, IconMinimize, IconRotate, IconRotateClockwise, IconZoomIn, IconZoomOut } from "@tabler/icons-react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import type { BuildingViewCommand } from "@/components/three/public-building-view";
import { SceneBoundary } from "@/components/three/scene-boundary";
import type { CondoCopy } from "./marketing-shared";
import styles from "./home.module.css";

const PublicBuildingView = lazy(() => import("@/components/three/public-building-view"));
const modelSource = "https://sketchfab.com/3d-models/low-rise-modern-condo-2-2aaa4c5fb7c24e829973ea4576db41ba";

export function Condo3DShowcase({ copy, heroIntroFinished }: { copy: CondoCopy["showcase3D"]; heroIntroFinished: boolean }) {
  const figureRef = useRef<HTMLElement>(null);
  const topicsRef = useRef<HTMLElement>(null);
  const fullscreenButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFullscreenFocus = useRef(false);
  const [model, setModel] = useState<{ modelUrl: string | null; credit: boolean } | null>(null);
  const [topicsVisible, setTopicsVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState(0);
  const [command, setCommand] = useState<BuildingViewCommand | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenFallback, setFullscreenFallback] = useState(false);
  const autoplay = playing && topicsVisible;

  useEffect(() => {
    const syncFullscreen = () => {
      restoreFullscreenFocus.current = true;
      setFullscreen(document.fullscreenElement === figureRef.current);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  useEffect(() => {
    if (!restoreFullscreenFocus.current) return;
    fullscreenButtonRef.current?.focus();
    restoreFullscreenFocus.current = false;
  }, [fullscreen, fullscreenFallback]);

  useEffect(() => {
    if (!fullscreenFallback) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        restoreFullscreenFocus.current = true;
        setFullscreenFallback(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [fullscreenFallback]);

  async function toggleFullscreen() {
    restoreFullscreenFocus.current = true;
    if (fullscreenFallback) {
      setFullscreenFallback(false);
    } else if (document.fullscreenElement === figureRef.current) {
      await document.exitFullscreen();
    } else if (figureRef.current?.requestFullscreen) {
      try {
        await figureRef.current.requestFullscreen();
      } catch {
        setFullscreenFallback(true);
      }
    } else {
      setFullscreenFallback(true);
    }
  }

  useEffect(() => {
    let cancelled = false;
    let controller: AbortController | null = null;

    async function refreshModel() {
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch("/api/public/showcase-model", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Model lookup failed");
        const result: { modelUrl: string | null; credit: boolean } = await response.json();
        if (!cancelled) setModel(result);
      } catch (error) {
        if (!cancelled && !(error instanceof DOMException && error.name === "AbortError")) {
          setModel((current) => current ?? { modelUrl: null, credit: false });
        }
      }
    }

    void refreshModel();
    const timer = window.setInterval(() => { if (!document.hidden) void refreshModel(); }, 60_000);
    const onVisible = () => { if (!document.hidden) void refreshModel(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    const topics = topicsRef.current;
    if (!topics) return;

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
        if (entry.target === topics) {
          inView = entry.isIntersecting;
          onVisibilityChange();
        }
      }
    });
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

  const loading = (
    <span className={`${styles.showcaseStatus} ${styles.showcaseLoading}`} role="status">
      <span className={styles.showcaseSpinner} aria-hidden="true" />
      <span>{copy.loading}</span>
    </span>
  );
  const fallback = <span className={styles.showcaseStatus} role="status">{copy.unavailable}</span>;
  const fullscreenActive = fullscreen || fullscreenFallback;
  const modelControls = (
    <div className={`${styles.stepControls} ${styles.showcaseModelControls}`} role="group" aria-label={copy.controls}>
      <button type="button" aria-label={copy.zoomOut} onClick={() => setCommand({ action: "zoomOut" })}>
        <IconZoomOut aria-hidden="true" size={18} />
      </button>
      <button type="button" aria-label={copy.zoomIn} onClick={() => setCommand({ action: "zoomIn" })}>
        <IconZoomIn aria-hidden="true" size={18} />
      </button>
      <button type="button" aria-label={copy.left} onClick={() => setCommand({ action: "left" })}>
        <IconRotate aria-hidden="true" size={18} />
      </button>
      <button type="button" aria-label={copy.right} onClick={() => setCommand({ action: "right" })}>
        <IconRotateClockwise aria-hidden="true" size={18} />
      </button>
      <button type="button" aria-label={copy.reset} onClick={() => setCommand({ action: "reset" })}>
        <IconArrowBackUp aria-hidden="true" size={18} />
      </button>
      <button ref={fullscreenButtonRef} type="button" aria-label={fullscreenActive ? copy.exitFullscreen : copy.fullscreen} onClick={() => void toggleFullscreen()}>
        {fullscreenActive ? <IconMinimize aria-hidden="true" size={18} /> : <IconMaximize aria-hidden="true" size={18} />}
      </button>
    </div>
  );

  return (
    <section id="showcase-3d" className={`${styles.darkSection} ${styles.showcaseSection}`} aria-labelledby="showcase-3d-title">
      {model?.modelUrl && <link rel="preload" as="fetch" crossOrigin="anonymous" href={model.modelUrl} />}
      <div className={`${styles.shell} ${styles.showcaseLayout}`} data-reveal>
        <header className={styles.showcaseIntro}>
          <h2 id="showcase-3d-title">{copy.heading}</h2>
          {!fullscreenActive && modelControls}
        </header>
        <figure className={styles.showcaseFigure} ref={figureRef} data-fullscreen-fallback={fullscreenFallback}>
          <div className={styles.showcaseViewport}>
            {model?.modelUrl && (heroIntroFinished || topicsVisible) ? (
              <SceneBoundary key={model.modelUrl} fallback={fallback}>
                {/* Canvas forwards asset suspension here so the loader stays in the page's React root. */}
                <Suspense fallback={loading}>
                  <PublicBuildingView modelUrl={model.modelUrl} command={command} label={copy.model} fallback={fallback} />
                </Suspense>
              </SceneBoundary>
            ) : model && !model.modelUrl ? fallback : loading}
          </div>
          {fullscreenActive && modelControls}
          {model?.credit && (
            <figcaption className={styles.showcaseCredit}>
              <a href={modelSource}>Low Rise Modern Condo 2</a> · aitortilla01 · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
            </figcaption>
          )}
        </figure>
        <aside
          className={styles.showcaseTopics}
          ref={topicsRef}
          aria-label={copy.topics}
          onFocus={(event) => {
            if (event.target.matches(":focus-visible") && !event.currentTarget.contains(event.relatedTarget)) setPlaying(false);
          }}
        >
          <div className={styles.showcaseIndicators} aria-hidden="true">
            {copy.slides.map((slide, index) => <span key={slide.title} data-active={index === active} />)}
          </div>
          <div aria-live={autoplay ? "off" : "polite"} className={styles.showcaseStory}>
            {copy.slides.map((slide, index) => (
              <div key={slide.title} className={styles.showcaseStoryContent} data-active={index === active} aria-hidden={index !== active}>
                <h3>{slide.title}</h3>
                <p>{slide.description}</p>
                {slide.href && (
                  <a href={slide.href} className={styles.showcaseLink} tabIndex={index === active ? undefined : -1}>
                    {slide.link}<IconArrowRight aria-hidden="true" size={16} />
                  </a>
                )}
              </div>
            ))}
          </div>
          <div className={styles.stepControls} role="group" aria-label={copy.topics}>
            <button type="button" aria-label={copy.previous} onClick={() => selectTopic(-1)}>
              <IconChevronLeft aria-hidden="true" size={18} />
            </button>
            <button type="button" aria-label={copy.next} onClick={() => selectTopic(1)}>
              <IconChevronRight aria-hidden="true" size={18} />
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
