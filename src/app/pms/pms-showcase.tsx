"use client";

import { IconArrowDown, IconArrowRight, IconBolt, IconChevronLeft, IconChevronRight, IconPlayerPause, IconPlayerPlay } from "@tabler/icons-react";
import Image from "next/image";
import { BrandImage, BrandName } from "@/components/branding";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { condoContent, condoName } from "@/lib/condo-home-content";
import { landingContent } from "@/lib/landing-content";
import {
  MarketingHeader,
  ScrollToTop,
  Photo,
  type CondoCopy,
  useImageSelection,
  useMarketingMotion,
} from "../marketing-shared";
import home from "../home.module.css";
import styles from "./pms.module.css";

type Solution = typeof landingContent.en;

const showTechnologyPartner = false;

const heroImages = [
  "/pms/hero-property-team.webp",
  "/pms/hero-guest-arrival.webp",
  "/pms/hero-facility-service.webp",
] as const;

const spaceImages = [
  ["property", "/pms/unit-management.webp"],
  ["office", "/pms/company-tenancy.webp"],
  ["facilities", "/pms/facility-booking.webp"],
  ["customers", "/pms/customer-app.webp"],
  ["accommodation", "/pms/guest-accommodation.webp"],
  ["maintenance", "/pms/service-operations.webp"],
] as const;

function Heading({ id, label, title, children, align = "right" }: {
  id: string;
  label: string;
  title: string;
  children?: ReactNode;
  align?: "center" | "right";
}) {
  return (
    <div className={styles.heading} data-align={align} data-heading={id} data-reveal data-parallax>
      <p className={styles.headingLabel} aria-hidden="true">{label}</p>
      <h2 id={id}>{title}</h2>
      {children && <p className={styles.intro}>{children}</p>}
    </div>
  );
}

function ShowcaseHero({ solution, number }: { solution: Solution; number: Intl.NumberFormat }) {
  const stats = [4, 2, 1];
  const { active, selected, loaded, selectImage, markImageLoaded } = useImageSelection();
  const [playing, setPlaying] = useState(false);
  const labels = solution.heroCarousel;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!preference.matches);

    function onMotionChange(event: MediaQueryListEvent) {
      if (event.matches) setPlaying(false);
    }

    preference.addEventListener("change", onMotionChange);
    return () => preference.removeEventListener("change", onMotionChange);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => selectImage((selected + 1) % heroImages.length), 6500);
    return () => window.clearTimeout(timer);
  }, [playing, selected, selectImage]);

  function showSlide(index: number) {
    setPlaying(false);
    selectImage((index + heroImages.length) % heroImages.length);
  }

  return (
    <section className={styles.hero} aria-labelledby="pms-title">
      <div className={styles.heroMedia} aria-hidden="true">
        {heroImages.map((image, index) => (
          <div key={image} className={styles.heroSlide} data-active={active === index}>
            {(active === index || selected === index || loaded.has(index)) && (
              <Image
                src={image}
                alt=""
                fill
                unoptimized
                className={home.photo}
                priority={index === 0}
                onLoad={() => markImageLoaded(index)}
              />
            )}
          </div>
        ))}
      </div>
      <div className={`${home.shell} ${styles.heroShell}`}>
        <div className={styles.heroContent}>
          <p className={styles.eyebrow}>Ayer Apex PMS <span aria-hidden="true">/</span> {solution.heroBadge}</p>
          <h1 id="pms-title">{solution.teamsHeroTitle}</h1>
          <p className={styles.heroDescription}>{solution.workflowsDescription}</p>
          <div className={styles.actions}>
            <Link href="/login" className={`${home.button} ${styles.primaryAction}`}>
              {solution.open}<IconArrowRight aria-hidden="true" size={18} />
            </Link>
            <a href="#platform" className={styles.textAction}>
              {solution.explore}<IconArrowDown aria-hidden="true" size={17} />
            </a>
          </div>
        </div>
        <div className={styles.heroFooter}>
          <div className={styles.carouselControls} role="group" aria-label={labels.label}>
            <button type="button" aria-label={labels.previous} onClick={() => showSlide(selected - 1)}>
              <IconChevronLeft aria-hidden="true" size={19} />
            </button>
            <div className={styles.carouselDots}>
              {heroImages.map((image, index) => (
                <button key={image} type="button" aria-label={`${labels.photo} ${number.format(index + 1)}`} aria-pressed={selected === index} onClick={() => showSlide(index)} />
              ))}
            </div>
            <button type="button" aria-label={labels.next} onClick={() => showSlide(selected + 1)}>
              <IconChevronRight aria-hidden="true" size={19} />
            </button>
            <button type="button" aria-label={playing ? labels.pause : labels.play} onClick={() => setPlaying((value) => !value)}>
              {playing ? <IconPlayerPause aria-hidden="true" size={17} /> : <IconPlayerPlay aria-hidden="true" size={17} />}
            </button>
          </div>
          <dl className={styles.stats}>
            {stats.map((value, index) => (
              <div key={value}>
                <dt>{solution.stats[index]}</dt>
                <dd>{number.format(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

function SpaceExplorer({ copy }: { copy: CondoCopy }) {
  const { active, selected, loaded, selectImage, markImageLoaded } = useImageSelection();
  const explorerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const paused = hovered || focused;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    if (explorerRef.current) observer.observe(explorerRef.current);
    return () => {
      preference.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!visible || paused || reducedMotion || active !== selected) return;
    const timer = window.setTimeout(() => selectImage((selected + 1) % spaceImages.length), 6500);
    return () => window.clearTimeout(timer);
  }, [active, selected, visible, paused, reducedMotion, selectImage]);

  return (
    <section id="property-hospitality" className={`${styles.section} ${styles.spaces}`} aria-labelledby="hospitality-title">
      <div className={home.shell}>
        <Heading id="hospitality-title" label={copy.hospitality} title={copy.hospitalityTitle}>
          {copy.operationsDescription}
        </Heading>
        <div
          ref={explorerRef}
          className={styles.spaceExplorer}
          data-reveal
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
          }}
        >
          <ol className={styles.spaceOptions} role="list" aria-label={copy.hospitalityTitle}>
            {spaceImages.map(([id], index) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={selected === index}
                  aria-controls={`pms-space-${id}`}
                  onClick={() => selectImage(index)}
                >
                  {copy.hospitalityItems[id].title}
                  <IconArrowRight aria-hidden="true" size={17} stroke={1.5} />
                </button>
              </li>
            ))}
          </ol>

          <div className={styles.spaceStage}>
            <div className={styles.spaceMedia} aria-hidden="true">
              {spaceImages.map(([id, image], index) => (
                <div className={styles.spaceImage} data-active={active === index} key={id}>
                  {(active === index || selected === index || loaded.has(index)) && (
                    <Photo src={image} sizes="(max-width: 900px) 92vw, 59vw" onLoad={() => markImageLoaded(index)} />
                  )}
                </div>
              ))}
            </div>
            <div className={styles.spaceStory} aria-live={paused || reducedMotion ? "polite" : "off"}>
              {spaceImages.map(([id], index) => (
                <article id={`pms-space-${id}`} hidden={active !== index} key={id}>
                  <h3>{copy.hospitalityItems[id].title}</h3>
                  <p>{copy.hospitalityItems[id].description}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Platform({ solution, number }: { solution: Solution; number: Intl.NumberFormat }) {
  return (
    <section id="platform" className={`${styles.section} ${styles.platform}`} aria-labelledby="platform-title">
      <div className={home.shell}>
        <Heading id="platform-title" label={solution.nav[0]} title={solution.platformTitle} align="center">
          {solution.platformDescription}
        </Heading>
        <ol className={styles.platformMap} role="list" data-reveal>
          {solution.components.map(({ title, audience, description }, index) => (
            <li key={title}>
              <span className={styles.platformNumber} aria-hidden="true">{number.format(index + 1).padStart(2, number.format(0))}</span>
              <div>
                <h3>{title}</h3>
                <p className={styles.audience}>{audience}</p>
                <p className={styles.componentDescription}>{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const capabilityPhotos = [
  ["property", "/pms/unit-management.webp"],
  ["bookings", "/pms/facility-booking.webp"],
  ["visitors", "/pms/hero-guest-arrival.webp"],
  ["maintenance", "/pms/service-operations.webp"],
  ["payments", "/pms/customer-app.webp"],
  ["smartRoom", "/pms/guest-accommodation.webp"],
  ["reporting", "/pms/operations-hero.webp"],
  ["identity", "/pms/hero-property-team.webp"],
] as const;

function Capabilities({ copy }: { copy: CondoCopy }) {
  return (
    <section id="capabilities" className={styles.section} aria-labelledby="capabilities-title">
      <div className={home.shell}>
        <Heading id="capabilities-title" label={copy.capabilities} title={copy.capabilitiesTitle} align="center">
          {copy.operationsDescription}
        </Heading>
        <ul className={[home.capabilitiesGrid, styles.capabilityCards].join(" ")} role="list">
          {capabilityPhotos.map(([id, src]) => {
            const { title, description } = copy.capabilityItems[id];
            return (
              <li key={id} data-reveal>
                <div className={styles.capabilityPhoto}>
                  <Photo src={src} sizes="(max-width: 640px) 92vw, (max-width: 1040px) 46vw, 25vw" />
                </div>
                <div className={styles.capabilityCopy}>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Workflows({ solution, number }: { solution: Solution; number: Intl.NumberFormat }) {
  const [active, setActive] = useState(0);

  return (
    <section id="workflows" className={`${styles.section} ${styles.workflows}`} aria-labelledby="workflows-title">
      <div className={home.shell}>
        <Heading id="workflows-title" label={solution.nav[2]} title={solution.workflowsTitle} align="center">
          {solution.workflowsDescription}
        </Heading>
        <div className={styles.workflowStage} data-reveal>
          <div className={styles.workflowOptions} role="group" aria-label={solution.nav[2]}>
            {solution.journeys.map(({ title }, index) => (
              <button
                key={index}
                type="button"
                aria-pressed={active === index}
                aria-controls={`pms-workflow-${index}`}
                onClick={() => setActive(index)}
              >
                {title}
              </button>
            ))}
          </div>
          {solution.journeys.map(({ title, steps }, index) => (
            <div id={`pms-workflow-${index}`} key={index} hidden={active !== index}>
              <ol className={styles.timeline} aria-label={title} role="list">
                {steps.map((step, stepIndex) => (
                  <li key={step}>
                    <span className={styles.timelineMarker} aria-hidden="true">
                      {number.format(stepIndex + 1).padStart(2, number.format(0))}
                    </span>
                    <span className={styles.timelineLabel}>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Integrations({ solution }: { solution: Solution }) {
  return (
    <section id="integrations" className={styles.section} aria-labelledby="integration-scope">
      <div className={home.shell}>
        <Heading id="integration-scope" label={solution.nav[3]} title={solution.scopeTitle}>
          {solution.scopeDescription}
        </Heading>
        <div className={styles.integrationLayout}>
          <div className={styles.boundaries} data-reveal>
            {solution.boundaries.map(({ title, description }) => (
              <article key={title}>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
          <section className={`${home.locationPanel} ${styles.ev}`} id="ev-charging" aria-labelledby="ev-title" data-reveal>
            <Photo src="/pms/charging-interface.webp" sizes="(max-width: 1500px) 92vw, 86rem" />
            <div className={`${home.locationCopy} ${styles.evCopy}`}>
              <p className={styles.eyebrow}><IconBolt aria-hidden="true" size={17} />{solution.optional}</p>
              <h3 id="ev-title">{solution.evTitle}</h3>
              <p>{solution.evDescription}</p>
              <p className={styles.evNote}>{solution.evNote}</p>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}

function TechnologyPartner({ copy, solution }: { copy: CondoCopy; solution: Solution }) {
  return (
    <section id="developer" className={`${styles.section} ${styles.technology}`} aria-labelledby="developer-title">
      <div className={home.shell}>
          <Heading id="developer-title" label={copy.technologyPartner} title="Future Hub Myanmar">
            {copy.developerDescription}
          </Heading>
        <div className={styles.technologyInner}>
          <div className={styles.actions}>
            <Link href="/#developer" className={styles.textAction}>{condoName}<IconArrowRight aria-hidden="true" size={17} /></Link>
          </div>
          <div className={styles.portal} data-reveal>
            <h3>{solution.closingTitle}</h3>
            <p>{solution.closingDescription}</p>
            <Link href="/login" className={`${home.button} ${styles.primaryAction}`}>{solution.signIn}<IconArrowRight aria-hidden="true" size={17} /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PmsShowcase() {
  const { lang } = useTranslation();
  const solution = landingContent[lang];
  const condo = condoContent[lang];
  const mainRef = useMarketingMotion();
  const number = new Intl.NumberFormat(lang === "mm" ? "my-MM" : "en");
  const navigation = [
    { href: "#platform", label: solution.nav[0] },
    { href: "#property-hospitality", label: solution.spacesNav },
    { href: "#capabilities", label: condo.capabilities },
    { href: "#workflows", label: solution.nav[2] },
    { href: "#integrations", label: solution.nav[3] },
    { href: "/", label: condoName },
  ];

  return (
    <div className={`${home.site} ${styles.showcase}`} lang={lang === "mm" ? "my" : "en"}>
      <MarketingHeader
        home={{ href: "/", label: "Ayer Apex home" }}
        links={navigation}
        action={{ href: "/login", label: solution.signIn }}
        navigationId="pms-navigation"
      />
      <main id="top" ref={mainRef}>
        <ShowcaseHero solution={solution} number={number} />
        <Platform solution={solution} number={number} />
        <section id="commercial-intro" className={`${styles.section} ${styles.commercialIntro}`} aria-labelledby="commercial-intro-title">
          <div className={home.shell}>
            <Heading id="commercial-intro-title" label="Ayer Apex PMS" title={solution.commercialIntro} align="center">
              {solution.commercialIntroDescription}
            </Heading>
            <div className={`${home.pmsPreviewMedia} ${styles.commercialVideo}`}>
              <video
                src="/videos/v2.mp4"
                aria-label={solution.commercialIntro}
                controls
                playsInline
                preload="metadata"
              />
            </div>
          </div>
        </section>
        <SpaceExplorer copy={condo} />
        <Capabilities copy={condo} />
        <Workflows solution={solution} number={number} />
        <Integrations solution={solution} />
        {showTechnologyPartner && <TechnologyPartner copy={condo} solution={solution} />}
      </main>

      <ScrollToTop />
      <footer className={styles.footer}>
        <div className={`${home.shell} ${styles.footerGrid}`}>
          <div>
            <a href="#top" className={home.brand} aria-label="Ayer Apex PMS">
              <BrandImage alt="" width={108} height={72} />
              <span className="ayer-wordmark"><BrandName /></span>
            </a>
            <h2>{solution.solutionLabel}</h2>
            <p>{solution.footerDescription}</p>
          </div>
          <div>
            <h2>{solution.quickLinks}</h2>
            {navigation.map(({ href, label }) => href.startsWith("#") ? (
              <a href={href} key={href}>{label}</a>
            ) : (
              <Link href={href} key={href}>{label}</Link>
            ))}
          </div>
          <div>
            <h2>{solution.nav[3]}</h2>
            <a href="#integration-scope">{solution.scopeTitle}</a>
            <a href="#ev-charging">{solution.evTitle}</a>
            {showTechnologyPartner && <a href="#developer">{condo.technologyPartner}</a>}
          </div>
        </div>
        <p className={`${home.shell} ${styles.copyright}`}>© {new Date().getFullYear()} {solution.copyright}</p>
      </footer>
    </div>
  );
}
