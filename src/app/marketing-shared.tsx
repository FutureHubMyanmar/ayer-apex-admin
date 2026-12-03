"use client";

import {
  IconBuildingCommunity,
  IconCalendarCheck,
  IconCreditCard,
  IconDeviceRemote,
  IconDoorEnter,
  IconMenu2,
  IconReportAnalytics,
  IconShieldCheck,
  IconTools,
  IconX,
} from "@tabler/icons-react";
import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { condoContent, condoImages, hospitalitySpaces } from "@/lib/condo-home-content";
import styles from "./home.module.css";

export type CondoCopy = typeof condoContent.en;

const capabilityIcons = [
  ["property", IconBuildingCommunity],
  ["bookings", IconCalendarCheck],
  ["visitors", IconDoorEnter],
  ["maintenance", IconTools],
  ["payments", IconCreditCard],
  ["smartRoom", IconDeviceRemote],
  ["reporting", IconReportAnalytics],
  ["identity", IconShieldCheck],
] as const;

export function Photo({ src, alt = "", sizes = "100vw", priority = false, onLoad }: {
  src: string;
  alt?: string;
  sizes?: string;
  priority?: boolean;
  onLoad?: () => void;
}) {
  return <Image src={src} alt={alt} sizes={sizes} priority={priority} onLoad={onLoad} fill className={styles.photo} />;
}

export function SectionHeading({ id, label, title, children, align = "left", parallax = true }: {
  id: string;
  label: string;
  title?: string;
  children?: ReactNode;
  align?: "left" | "center" | "right";
  parallax?: boolean;
}) {
  return (
    <div className={styles.sectionHeading} data-align={align} data-has-title={Boolean(title)} data-reveal data-parallax={parallax || undefined}>
      <h2 id={id} className={styles.sectionLabel}>{label}</h2>
      {title && <p className={styles.sectionTitle}>{title}</p>}
      {children && <p className={styles.sectionIntro}>{children}</p>}
    </div>
  );
}

export function useImageSelection() {
  const [{ active, selected, loaded }, setSelection] = useState(() => ({
    active: 0,
    selected: 0,
    loaded: new Set<number>(),
  }));

  const selectImage = useCallback((index: number) => {
    setSelection((current) => ({
      ...current,
      selected: index,
      active: current.loaded.has(index) ? index : current.active,
    }));
  }, []);

  function markImageLoaded(index: number) {
    setSelection((current) => {
      if (current.loaded.has(index)) return current;
      return {
        ...current,
        active: current.selected === index ? index : current.active,
        loaded: new Set(current.loaded).add(index),
      };
    });
  }

  return { active, selected, loaded, selectImage, markImageLoaded };
}

type MarketingLink = { href: string; label: string };

export function MarketingHeader({ home, links, action, navigationId }: {
  home: MarketingLink;
  links: readonly MarketingLink[];
  action: MarketingLink;
  navigationId: string;
}) {
  const { lang, setLang } = useTranslation();
  const copy = condoContent[lang];
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [headerRevealed, setHeaderRevealed] = useState(false);

  useEffect(() => {
    let lastScrollY = Math.max(0, window.scrollY);

    function handleScroll() {
      const currentScrollY = Math.max(0, window.scrollY);
      setScrolled(currentScrollY > 48);

      if (currentScrollY === 0) {
        setHeaderRevealed(false);
        lastScrollY = currentScrollY;
      } else if (Math.abs(currentScrollY - lastScrollY) >= 8) {
        setHeaderRevealed(currentScrollY < lastScrollY);
        lastScrollY = currentScrollY;
      }
    }

    setScrolled(lastScrollY > 48);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={styles.header}
      data-scrolled={scrolled}
      data-revealed={headerRevealed}
      data-menu-open={menuOpen}
      onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) {
          setMenuOpen(false);
          menuButtonRef.current?.focus();
        }
      }}
    >
      <div className={`${styles.shell} ${styles.headerInner}`}>
        <a href={home.href} className={styles.brand} aria-label={home.label} onClick={() => setMenuOpen(false)}>
          <Image
            src={scrolled ? "/sky-haven-blue-gradient.png" : "/sky-haven-logo-transparent.png"}
            alt=""
            width={108}
            height={72}
            loading="eager"
          />
        </a>
        <nav id={navigationId} className={styles.nav} data-open={menuOpen} aria-label={copy.navLabel}>
          {links.map(({ href, label }) => href.startsWith("#") ? (
            <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>
          ) : (
            <Link key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</Link>
          ))}
        </nav>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.language}
            lang={lang === "mm" ? "en" : "my"}
            aria-label={lang === "mm" ? "Switch to English" : "မြန်မာဘာသာသို့ ပြောင်းရန်"}
            onClick={() => setLang(lang === "mm" ? "en" : "mm")}
          >
            {lang === "mm" ? "EN" : "မြန်မာ"}
          </button>
          <a className={`${styles.button} ${styles.outline}`} href={action.href} onClick={() => setMenuOpen(false)}>{action.label}</a>
          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            aria-label={copy.menu}
            aria-expanded={menuOpen}
            aria-controls={navigationId}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <IconX aria-hidden="true" /> : <IconMenu2 aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function useMarketingMotion() {
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const main = mainRef.current;
    if (!main || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, boundingClientRect, rootBounds } of entries) {
        const outside = boundingClientRect.bottom <= (rootBounds?.top ?? 0) ? "above" : "below";
        (target as HTMLElement).dataset.revealState = isIntersecting ? "visible" : outside;
      }
    }, { rootMargin: "-24px 0px" });

    main.querySelectorAll("[data-reveal]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const headings = mainRef.current?.querySelectorAll<HTMLElement>("[data-parallax]");
    if (!headings?.length) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function updateParallax() {
      frame = 0;
      const viewportHeight = window.innerHeight;
      if (!viewportHeight) return;
      headings?.forEach((heading) => {
        const bounds = heading.getBoundingClientRect();
        if (bounds.bottom < 0 || bounds.top > viewportHeight) return;
        const progress = Math.max(-1, Math.min(1, (viewportHeight / 2 - bounds.top) / viewportHeight));
        heading.style.setProperty("--section-background-offset", `${(progress * 32).toFixed(2)}px`);
        heading.style.setProperty("--section-content-offset", `${(progress * -14).toFixed(2)}px`);
      });
    }

    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(updateParallax);
    }

    function updateMotionPreference() {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.cancelAnimationFrame(frame);
      frame = 0;

      if (motionPreference.matches) {
        headings?.forEach((heading) => {
          heading.style.removeProperty("--section-background-offset");
          heading.style.removeProperty("--section-content-offset");
        });
        return;
      }

      window.addEventListener("scroll", scheduleUpdate, { passive: true });
      window.addEventListener("resize", scheduleUpdate);
      scheduleUpdate();
    }

    updateMotionPreference();
    motionPreference.addEventListener("change", updateMotionPreference);
    return () => {
      motionPreference.removeEventListener("change", updateMotionPreference);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.cancelAnimationFrame(frame);
      headings.forEach((heading) => {
        heading.style.removeProperty("--section-background-offset");
        heading.style.removeProperty("--section-content-offset");
      });
    };
  }, []);

  return mainRef;
}

export function HospitalitySection({ copy, number }: { copy: CondoCopy; number: Intl.NumberFormat }) {
  return (
    <section id="property-hospitality" className={`${styles.lightSection} ${styles.hospitalitySection}`} aria-labelledby="hospitality-title">
      <div className={styles.shell}>
        <SectionHeading id="hospitality-title" label={copy.hospitality} title={copy.hospitalityTitle} align="right">
          {copy.operationsDescription}
        </SectionHeading>
        <ol className={styles.hospitalityGrid} role="list">
          {hospitalitySpaces.map(({ id, image }, index) => {
            const { title, description } = copy.hospitalityItems[id];
            return (
              <li key={id} data-reveal>
                <div className={styles.hospitalityPhoto}>
                  <Photo src={image} sizes="(max-width: 640px) 94vw, (max-width: 1040px) 46vw, 30vw" />
                </div>
                <div className={styles.hospitalityCopy}>
                  <span aria-hidden="true">{number.format(index + 1).padStart(2, number.format(0))}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export function DeveloperSection({ copy, children }: { copy: CondoCopy; children?: ReactNode }) {
  return (
    <section id="developer" className={`${styles.darkSection} ${styles.developerSection}`} aria-labelledby="developer-title">
      <div className={styles.shell}>
        <SectionHeading id="developer-title" label={copy.developer} title={copy.developerTitle} align="center">
          {copy.developerDescription}
        </SectionHeading>
        <div className={styles.developerGrid} data-reveal>
          <div className={styles.developerPhoto}><Photo src={condoImages.lobby} sizes="(max-width: 768px) 46vw, 32vw" /></div>
          <dl>
            <div><dt>{copy.technologyPartner}</dt><dd>Future Hub Myanmar</dd></div>
            <div><dt>{copy.residentServices}</dt><dd>{copy.residentDescription}</dd></div>
          </dl>
          <div className={styles.developerPhoto}><Photo src={condoImages.courtyard} sizes="(max-width: 768px) 46vw, 32vw" /></div>
        </div>
        {children && <div className={styles.centerAction} data-reveal>{children}</div>}
      </div>
    </section>
  );
}

export function CapabilitiesSection({ copy, children }: { copy: CondoCopy; children?: ReactNode }) {
  return (
    <section id="capabilities" className={styles.darkSection} aria-labelledby="capabilities-title">
      <div className={styles.shell}>
        <SectionHeading id="capabilities-title" label={copy.capabilities} title={copy.capabilitiesTitle} align="center">
          {copy.operationsDescription}
        </SectionHeading>
        <ul className={styles.capabilitiesGrid} role="list">
          {capabilityIcons.map(([id, Icon]) => {
            const { title, description } = copy.capabilityItems[id];
            return (
              <li key={id} data-reveal>
                <Icon aria-hidden="true" size={28} stroke={1.5} />
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            );
          })}
        </ul>
        {children && <div className={styles.centerAction} data-reveal>{children}</div>}
      </div>
    </section>
  );
}
