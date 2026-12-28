"use client";

import { IconBath, IconBed, IconChevronLeft, IconChevronRight, IconMapPin, IconPlayerPause, IconPlayerPlay, IconPlus, IconRulerMeasure } from "@tabler/icons-react";
import Image from "next/image";
import { BrandImage, BrandName } from "@/components/branding";
import Link from "next/link";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import {
  condoBrand,
  condoContent,
  condoImages,
  condoName,
  enquiryEmail,
  galleryImages,
  officeAddress,
  officeDirections,
  officePhone,
  residences,
  sampleAvailability,
  specificationImages,
} from "@/lib/condo-home-content";
import {
  CapabilitiesSection,
  DeveloperSection,
  HospitalitySection,
  MarketingHeader,
  ScrollToTop,
  Photo,
  SectionHeading,
  type CondoCopy,
  useImageSelection,
  useMarketingMotion,
} from "./marketing-shared";
import styles from "./home.module.css";
import { ResidenceFloorPlan } from "./residence-floor-plan";
import { PenthousePreview } from "@/components/three/penthouse-preview";
import { ResidencePreview } from "@/components/three/residence-preview";
import { Condo3DShowcase } from "./condo-3d-showcase";
import { PmsVideoSection } from "./pms-video-section";

type Copy = CondoCopy;

const contactUrl = "https://skyhaven.com";
const showDeveloperSection = false;
const compactResidenceQuery = "(max-width: 65em), (max-width: 86em) and (hover: none) and (pointer: coarse)";

function subscribeResidenceLayout(onChange: () => void) {
  const media = window.matchMedia(compactResidenceQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getCompactResidenceLayout() {
  return window.matchMedia(compactResidenceQuery).matches;
}

function getServerResidenceLayout() {
  return false;
}

function SpecificationCard({ image, title, details }: Copy["specificationViews"][number] & { image: string }) {
  const detailsId = useId();
  const [expanded, setExpanded] = useState(false);

  return (
    <figure
      data-expanded={expanded}
      data-image-parallax
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setExpanded(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setExpanded(false);
      }}
    >
      <Photo src={image} sizes="(max-width: 480px) 92vw, (max-width: 1040px) 46vw, 32vw" />
      <figcaption>
        <button
          type="button"
          className={styles.specificationToggle}
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((current) => !current)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setExpanded(false);
          }}
        >
          <span>{title}</span>
        </button>
        <div id={detailsId} className={styles.specificationDetails} aria-hidden={!expanded}>
          <h3>{title}</h3>
          <ul>
            {details.map((detail) => <li key={detail}>{detail}</li>)}
          </ul>
        </div>
      </figcaption>
    </figure>
  );
}

function StepControls({ previous, next, onStep, children }: {
  previous: string;
  next: string;
  onStep: (direction: number) => void;
  children?: ReactNode;
}) {
  return (
    <div className={styles.stepControls}>
      {children}
      <button type="button" aria-label={previous} onClick={() => onStep(-1)}><IconChevronLeft aria-hidden="true" size={20} /></button>
      <button type="button" aria-label={next} onClick={() => onStep(1)}><IconChevronRight aria-hidden="true" size={20} /></button>
    </div>
  );
}

function Gallery({ copy }: { copy: Copy }) {
  const { active, selected, loaded, selectImage, markImageLoaded } = useImageSelection();
  const galleryRef = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const autoplay = playing && visible;

  useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    setPlaying(!motion.matches);

    function onMotionChange(event: MediaQueryListEvent) {
      if (event.matches) setPlaying(false);
    }

    function updateVisibility() {
      setVisible(inView && !document.hidden);
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateVisibility();
    });
    observer.observe(gallery);
    motion.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setTimeout(() => selectImage((selected + 1) % galleryImages.length), 5000);
    return () => window.clearTimeout(timer);
  }, [autoplay, selected, selectImage]);

  function showImage(index: number) {
    setPlaying(false);
    selectImage(index);
  }

  return (
    <section
      id="gallery"
      ref={galleryRef}
      className={styles.gallery}
      aria-labelledby="gallery-title"
      onFocus={(event) => {
        if (event.target.matches(":focus-visible") && !event.currentTarget.contains(event.relatedTarget)) setPlaying(false);
      }}
    >
      <div className={styles.galleryStage}>
        {galleryImages.map((src, index) => (
          <div key={src} className={styles.galleryImage} data-active={active === index} aria-hidden={active !== index}>
            {(selected === index || active === index || loaded.has(index)) && (
              <Photo
                src={src}
                alt={copy.galleryViews[index]}
                onLoad={() => markImageLoaded(index)}
              />
            )}
          </div>
        ))}
        <div className={styles.galleryHeading} data-reveal data-parallax>
          <h2 id="gallery-title">{copy.gallery}</h2>
        </div>
        <div className={styles.galleryBar}>
          <span aria-live={autoplay ? "off" : "polite"}>{copy.galleryViews[active]}</span>
          <StepControls
            previous={copy.previousImage}
            next={copy.nextImage}
            onStep={(direction) => showImage((selected + direction + galleryImages.length) % galleryImages.length)}
          >
            <button type="button" aria-label={playing ? copy.pauseGallery : copy.playGallery} onClick={() => setPlaying((value) => !value)}>
              {playing ? <IconPlayerPause aria-hidden="true" size={18} /> : <IconPlayerPlay aria-hidden="true" size={18} />}
            </button>
          </StepControls>
        </div>
      </div>
      <div className={styles.galleryThumbs}>
        {galleryImages.map((src, index) => (
          <button
            key={src}
            type="button"
            aria-label={copy.galleryViews[index]}
            aria-pressed={selected === index}
            onClick={() => showImage(index)}
          >
            <Photo src={src} sizes="20vw" />
          </button>
        ))}
      </div>
    </section>
  );
}

function EnquiryForm({ copy, preference, onPreferenceChange }: {
  copy: Copy;
  preference: string;
  onPreferenceChange: (value: string) => void;
}) {
  const [draftRequested, setDraftRequested] = useState(false);

  function prepareEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const residence = residences.findIndex(({ id }) => id === preference);
    const message = String(data.get("message") ?? "").trim();
    const body = [
      `Name: ${data.get("name")}`,
      `Email: ${data.get("email")}`,
      `Phone: ${data.get("phone")}`,
      `Residence: ${copy.residenceTypes[residence]?.title ?? copy.undecided}`,
      "",
      message,
    ].join("\r\n");

    setDraftRequested(true);
    window.location.href = `mailto:${enquiryEmail}?subject=${encodeURIComponent(`${condoName} enquiry`)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <form className={styles.enquiryForm} onSubmit={prepareEnquiry} onChange={() => setDraftRequested(false)}>
      <div className={styles.formGrid}>
        <label>
          {copy.name} *
          <input name="name" placeholder={copy.name} autoComplete="name" required maxLength={120} />
        </label>
        <label>
          {copy.email} *
          <input name="email" placeholder={copy.email} type="email" autoComplete="email" required maxLength={160} />
        </label>
        <label>
          {copy.phone}
          <input name="phone" placeholder={copy.phone} type="tel" autoComplete="tel" maxLength={40} />
        </label>
        <label>
          {copy.preference}
          <select value={preference} onChange={(event) => onPreferenceChange(event.target.value)}>
            <option value="">{copy.undecided}</option>
            {residences.map(({ id }, index) => <option key={id} value={id}>{copy.residenceTypes[index].title}</option>)}
          </select>
        </label>
        <label className={styles.formMessage}>
          {copy.message}
          <textarea name="message" rows={3} maxLength={600} placeholder={copy.messagePlaceholder} />
        </label>
      </div>
      <button type="submit" className={styles.button} aria-describedby="enquiry-form-note">{copy.prepareEnquiry}</button>
      <p id="enquiry-form-note" className={styles.formNote}>{copy.formNote}</p>
      {draftRequested && (
        <p className={styles.formNote} role="status">{copy.emailReady} <a href={`mailto:${enquiryEmail}`}>{enquiryEmail}</a>.</p>
      )}
    </form>
  );
}

const floorPlanIndexes = residences.flatMap(({ bedrooms }, index) => bedrooms === 1 ? [] : [index]);

function ResidenceList({ copy, number, onSelectPlan }: {
  copy: Copy;
  number: Intl.NumberFormat;
  onSelectPlan: (index: number) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollIndex, setScrollIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [selection, setSelection] = useState<{ index: number; open: boolean } | null>(null);
  const compact = useSyncExternalStore(subscribeResidenceLayout, getCompactResidenceLayout, getServerResidenceLayout);

  const previewIndex = focusIndex ?? hoverIndex ?? scrollIndex;
  let activeIndex = previewIndex;
  if (selection?.open) activeIndex = selection.index;
  if (selection && !selection.open && selection.index === previewIndex) activeIndex = null;

  useEffect(() => {
    if (compact) return;
    const list = listRef.current;
    if (!list) return;

    const cards = Array.from(list.children);
    let frame = 0;
    let previousIndex: number | null = null;

    const readScrollPosition = () => {
      frame = 0;

      // Pick the card at a fixed reading line so the opening card can grow below it.
      const readingLine = window.innerHeight * 0.35;
      const bounds = list.getBoundingClientRect();
      let index: number | null = null;
      if (window.scrollY > 0 && bounds.top <= readingLine && bounds.bottom > readingLine) {
        for (let card = cards.length - 1; card >= 0; card--) {
          if (cards[card].getBoundingClientRect().top <= readingLine) {
            index = card;
            break;
          }
        }
      }

      if (index !== previousIndex) {
        previousIndex = index;
        setScrollIndex(index);
        setSelection(null);
      } else if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) {
        setSelection(null);
      }
    };

    function scheduleRead() {
      if (!frame) frame = window.requestAnimationFrame(readScrollPosition);
    }

    scheduleRead();
    window.addEventListener("scroll", scheduleRead, { passive: true });
    window.addEventListener("resize", scheduleRead);
    return () => {
      window.removeEventListener("scroll", scheduleRead);
      window.removeEventListener("resize", scheduleRead);
      window.cancelAnimationFrame(frame);
    };
  }, [compact]);

  return (
    <div className={styles.residenceList} ref={listRef} data-reveal>
      {residences.map(({ id, bedrooms, bathrooms, image, plan }, index) => {
        const residence = copy.residenceTypes[index];
        const expanded = compact || activeIndex === index;

        return (
          <article
            key={id}
            className={styles.residence}
            data-expanded={expanded}
            data-image-parallax
            onPointerMove={(event) => {
              if (compact || event.pointerType === "touch" || hoverIndex === index) return;
              setHoverIndex(index);
              setSelection(null);
            }}
            onPointerLeave={() => {
              if (hoverIndex !== index) return;
              setHoverIndex(null);
              if (focusIndex !== index && scrollIndex !== index) {
                setSelection((current) => current?.index === index ? null : current);
              }
            }}
            onFocus={(event) => {
              if (compact || focusIndex === index || !event.target.matches(":focus-visible")) return;
              setFocusIndex(index);
              setSelection(null);
            }}
            onBlur={(event) => {
              if (focusIndex !== index || event.currentTarget.contains(event.relatedTarget)) return;
              setFocusIndex(null);
              if (hoverIndex !== index && scrollIndex !== index) {
                setSelection((current) => current?.index === index ? null : current);
              }
            }}
            onKeyDown={(event) => {
              if (compact || event.key !== "Escape" || !expanded) return;
              event.currentTarget.querySelector("button")?.focus();
              setSelection({ index, open: false });
            }}
          >
            <Photo src={image} sizes="94vw" />
            <div className={styles.residenceCopy}>
              <h3 className={styles.residenceTitle}>
                {compact ? residence.title : (
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`residence-${id}`}
                  onClick={() => setSelection({ index, open: !expanded })}
                >
                  {residence.title}
                </button>
                )}
              </h3>
              <p>{residence.description}</p>
              <div className={styles.residenceDetails} id={`residence-${id}`} aria-hidden={!expanded}>
                <div className={styles.residenceDetailsInner}>
                  <dl>
                    <div>
                      <dt><IconBed aria-hidden="true" size={18} />{copy.bedrooms}</dt>
                      <dd>{number.format(bedrooms)}</dd>
                    </div>
                    <div>
                      <dt><IconBath aria-hidden="true" size={18} />{copy.bathrooms}</dt>
                      <dd>{number.format(bathrooms)}</dd>
                    </div>
                    <div>
                      <dt><IconRulerMeasure aria-hidden="true" size={18} />{copy.internalArea}</dt>
                      <dd>{number.format(plan.area)} m²</dd>
                    </div>
                  </dl>
                  {floorPlanIndexes.includes(index) && <a
                    href="#floor-plans"
                    className={styles.button}
                    tabIndex={expanded ? undefined : -1}
                    onClick={() => onSelectPlan(index)}
                  >
                    {copy.explorePlan}
                  </a>}
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function CondoHome() {
  const { lang } = useTranslation();
  const copy = condoContent[lang];
  const number = new Intl.NumberFormat(lang === "mm" ? "my-MM" : "en");
  const mainRef = useMarketingMotion();
  const [activePlan, setActivePlan] = useState(floorPlanIndexes[0]);
  const [showPlot, setShowPlot] = useState(false);
  const [heroIntroFinished, setHeroIntroFinished] = useState(false);
  const [preference, setPreference] = useState("");
  const currentPlan = residences[activePlan]?.plan;
  const bedrooms = residences[activePlan]?.bedrooms;
  const sample = bedrooms === 2 ? "07" : bedrooms === 3 ? "11" : null;
  const selectPlan = (index: number) => {
    setShowPlot(false);
    setActivePlan(index);
  };
  const planOrder = [...floorPlanIndexes, residences.length];
  const planControls = (
    <StepControls previous={copy.previousPlan} next={copy.nextPlan}
      onStep={(direction) => selectPlan(planOrder[(planOrder.indexOf(activePlan) + direction + planOrder.length) % planOrder.length])} />
  );
  const primaryLinks = [
    ["development", copy.development],
    ["residences", copy.residences],
    ["specification", copy.specification],
    ["location", copy.location],
    ["availability", copy.availability],
    ["capabilities", copy.capabilities],
  ];

  return (
    <div className={styles.site} lang={lang === "mm" ? "my" : "en"}>
      <MarketingHeader
        logo="/condo-home-white.png"
        logoOnly
        home={{ href: "/", label: copy.home }}
        links={[
          { href: "/", label: lang === "mm" ? "ပင်မ" : "Home" },
          ...primaryLinks
            .filter(([id]) => ["development", "specification", "location", "availability"].includes(id))
            .map(([id, label]) => ({ href: `#${id}`, label })),
        ]}
        action={{ href: "#enquiries", label: copy.enquire }}
        login={{ href: "/login", label: "Login" }}
        navigationId="home-navigation"
      />

      <main id="top" ref={mainRef}>
        <section className={styles.hero} aria-labelledby="hero-title" data-hero-intro data-image-parallax>
          <div className={styles.heroParallax}>
            <Image
              src={condoImages.tower}
              alt={copy.heroImage}
              fill
              priority
              unoptimized
              className={styles.photo}
              onLoad={({ currentTarget }) => {
                currentTarget.dataset.heroReady = "true";
                // A cancelled animation (including a motion preference change) also releases the viewer.
                void Promise.allSettled(currentTarget.getAnimations().map(animation => animation.finished))
                  .then(() => setHeroIntroFinished(true));
              }}
              onError={() => setHeroIntroFinished(true)}
            />
          </div>
          <div className={`${styles.shell} ${styles.heroInner}`}>
            <h1 id="hero-title"><span>{condoBrand.split(" ").map((word, index) => <span key={word}>{index > 0 && " "}{word}</span>)}</span> <em>Condo</em></h1>
            <div className={styles.heroBottom}>
              <p>{copy.heroDescription}</p>
              <a href="#residences" className={styles.button}>{copy.residences}</a>
            </div>
          </div>
        </section>

        <section id="overview" className={styles.darkSection} aria-labelledby="overview-title">
          <div className={styles.shell}>
            <div className={styles.overviewHead} data-parallax>
              <SectionHeading id="overview-title" label={copy.overview} parallax={false} />
              <div data-reveal>
                <dl className={styles.stats}>
                  {copy.facts.map(({ label, value }) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
              </div>
            </div>
            <div className={styles.overviewImages} data-reveal>
              <div data-image-parallax><Photo src={condoImages.lobby} sizes="(max-width: 640px) 32vw, 24vw" /></div>
              <div data-image-parallax><Photo src={condoImages.residentialTowers} alt={copy.residentialTowersImage} sizes="(max-width: 640px) 92vw, 45vw" /></div>
              <div data-image-parallax><Photo src="/room-views/bedroom.jpg" sizes="(max-width: 640px) 32vw, 24vw" /></div>
            </div>
          </div>
        </section>

        <Condo3DShowcase copy={copy.showcase3D} heroIntroFinished={heroIntroFinished} />

        <PmsVideoSection copy={copy} />

        <CapabilitiesSection copy={copy} />

        <section id="development" className={`${styles.lightSection} ${styles.developmentSection}`} aria-labelledby="development-title">
          <div className={styles.shell}>
            <SectionHeading id="development-title" label={copy.development} title={copy.developmentTitle} align="center">
              {copy.developmentDescription}
            </SectionHeading>
            <div className={styles.developmentImage} data-reveal data-image-parallax>
              <Photo src={condoImages.courtyard} alt={copy.galleryViews[3]} sizes="(max-width: 800px) 92vw, 85vw" />
            </div>
          </div>
        </section>

        <section id="residences" className={styles.darkSection} aria-labelledby="residences-title">
          <div className={styles.shell}>
            <SectionHeading id="residences-title" label={copy.residences} title={copy.residencesTitle} align="right" />
            <ResidenceList copy={copy} number={number} onSelectPlan={selectPlan} />
          </div>
        </section>

        <section id="floor-plans" className={styles.lightSection} aria-labelledby="floor-plan-title">
          <div className={styles.shell}>
            <SectionHeading id="floor-plan-title" label={copy.floorPlans} align="center" />
            <div className={styles.planSwitch} role="group" aria-label={copy.floorPlans}>
              {floorPlanIndexes.map((index) => (
                <button key={residences[index].id} type="button" aria-pressed={index === activePlan} onClick={() => selectPlan(index)}>
                  <span>{copy.residenceTypes[index].title}</span>
                </button>
              ))}
              <button type="button" aria-pressed={!currentPlan} onClick={() => selectPlan(residences.length)}>
                {lang === "mm" ? "နှစ်ထပ် ပင့်ဟောက်စ်" : "Duplex penthouse"}
              </button>
            </div>
            <div data-reveal>
              {sample && (
                <button className={styles.plotToggle} type="button" onClick={() => setShowPlot(!showPlot)}>
                  {showPlot ? (lang === "mm" ? "3D နမူနာ ကြည့်ရန်" : "Explore 3D sample")
                    : (lang === "mm" ? "2D ပုံစံနှင့် အချက်အလက်" : "View 2D plan & plot details")}
                </button>
              )}
              {sample && !showPlot ? (
                <div className={styles.furnishedPlan}>
                  <ResidencePreview key={sample} sample={sample} lang={lang} />
                  {planControls}
                </div>
              ) : !currentPlan ? (
                <div className={styles.furnishedPlan}>
                  <PenthousePreview lang={lang} />
                  {planControls}
                </div>
              ) : (
                <div className={styles.planGrid}>
                  <div className={styles.planDrawing}>
                    <ResidenceFloorPlan
                      key={currentPlan.plot}
                      plot={currentPlan.plot}
                      label={`${copy.layoutLabel} · ${copy.residenceTypes[activePlan].title} · ${copy.plot} ${currentPlan.plot}`}
                    />
                  </div>
                  <div className={styles.planDetails}>
                    <h3 aria-live="polite">{copy.plot}: {currentPlan.plot}</h3>
                    <dl>
                      <div><dt>{copy.floor}</dt><dd>{copy.availabilityFloors[currentPlan.floor]}</dd></div>
                      <div><dt>{copy.internalArea}</dt><dd>{number.format(currentPlan.area)} m²</dd></div>
                      <div><dt>{copy.externalArea}</dt><dd>{number.format(currentPlan.externalArea)} m²</dd></div>
                      <div><dt>{copy.orientation}</dt><dd>{copy.orientations[currentPlan.orientation]}</dd></div>
                      <div><dt>{copy.price}</dt><dd>{currentPlan.price ?? copy.reserved}</dd></div>
                      <div>
                        <dt>{copy.planStatus}</dt>
                        <dd className={styles.availabilityStatus} data-reserved={currentPlan.reserved}>{currentPlan.reserved ? copy.reserved : copy.available}</dd>
                      </div>
                    </dl>
                    <p>{copy.planNote}</p>
                    {planControls}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="availability" className={styles.darkSection} aria-labelledby="availability-title">
          <div className={styles.shell}>
            <SectionHeading id="availability-title" label={copy.availability} title={copy.availabilityTitle} align="right">
              {copy.availabilityIntro}
            </SectionHeading>
            <div className={styles.availabilityScroll} role="region" aria-labelledby="availability-title" tabIndex={0} data-reveal>
              <table className={styles.availabilityTable} role="table">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">{copy.plot}</th>
                    <th role="columnheader" scope="col">{copy.type}</th>
                    <th role="columnheader" scope="col">{copy.floor}</th>
                    <th role="columnheader" scope="col">{copy.area}</th>
                    <th role="columnheader" scope="col">{copy.price}</th>
                    <th role="columnheader" scope="col">{copy.status}</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {sampleAvailability.map(({ plot, type, floor, area, price, reserved }) => (
                    <tr key={plot} role="row">
                      <th role="rowheader" scope="row"><span className={styles.availabilityField} aria-hidden="true">{copy.plot}</span>{plot}</th>
                      <td role="cell">{copy.availabilityTypes[type]}</td>
                      <td role="cell"><span className={styles.availabilityField} aria-hidden="true">{copy.floor}</span>{copy.availabilityFloors[floor]}</td>
                      <td role="cell"><span className={styles.availabilityField} aria-hidden="true">{copy.area}</span>{area} m²</td>
                      <td role="cell"><span className={styles.availabilityField} aria-hidden="true">{copy.price}</span>{price ?? (reserved ? copy.reserved : copy.onRequest)}</td>
                      <td role="cell"><span className={styles.availabilityStatus} data-reserved={reserved}>{reserved ? copy.reserved : copy.available}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.centerAction}>
              <a href="#enquiries" className={styles.button} onClick={() => setPreference("")}>{copy.checkAvailability}</a>
            </div>
          </div>
        </section>

        <Gallery copy={copy} />

        <section id="specification" className={styles.lightSection} aria-labelledby="specification-title">
          <div className={styles.shell}>
            <SectionHeading id="specification-title" label={copy.specification} title={copy.specificationTitle} align="center" />
            <div className={styles.specificationGrid} data-reveal>
              {specificationImages.map((image, index) => (
                <SpecificationCard key={image} image={image} {...copy.specificationViews[index]} />
              ))}
            </div>
          </div>
        </section>

        <HospitalitySection copy={copy} number={number} />

        <section id="location" className={styles.darkSection} aria-labelledby="location-title">
          <div className={styles.shell}>
            <SectionHeading id="location-title" label={copy.location} align="right" />
            <div className={`${styles.locationPanel} ${styles.condoLocation}`} data-reveal>
              <Photo src={condoImages.tower} sizes="(max-width: 1500px) 92vw, 86rem" />
              <div className={styles.locationCopy}>
                <IconMapPin aria-hidden="true" size={28} stroke={1.5} />
                <h3>{copy.locationTitle}</h3>
                <address lang="en">{officeAddress}</address>
                <a href={officeDirections} className={`${styles.button} ${styles.outline}`}>{copy.directions}</a>
              </div>
            </div>
          </div>
        </section>

        {showDeveloperSection && (
          <DeveloperSection copy={copy}>
            <Link href="/pms" className={`${styles.button} ${styles.outline}`}>{copy.pmsShowcase}</Link>
          </DeveloperSection>
        )}

        <section id="enquiries" className={styles.lightSection} aria-labelledby="enquiries-title">
          <div className={styles.shell}>
            <SectionHeading id="enquiries-title" label={copy.enquiries} title={copy.enquiriesTitle} align="right">
              {copy.enquiriesDescription}
            </SectionHeading>
            <div className={styles.enquiryGrid} data-reveal>
              <div className={styles.enquiryPhoto}><Photo src="/room-views/living.jpg" sizes="(max-width: 640px) 92vw, 38vw" /></div>
              <EnquiryForm copy={copy} preference={preference} onPreferenceChange={setPreference} />
            </div>
          </div>
        </section>

        <section id="faq" className={`${styles.lightSection} ${styles.faqSection}`} aria-labelledby="faq-title">
          <div className={`${styles.shell} ${styles.faqGrid}`}>
            <SectionHeading id="faq-title" label={copy.faq} title={copy.faqTitle} />
            <div className={styles.faqItems} data-reveal>
              {copy.questions.map(({ question, answer }) => (
                <details key={question}>
                  <summary>{question}<IconPlus aria-hidden="true" size={20} /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <ScrollToTop />
      <footer className={styles.footer}>
        <div className={`${styles.shell} ${styles.footerGrid}`}>
          <div className={styles.footerBrand}>
            <a href="#top" className={styles.brand} aria-label={copy.home}>
              <BrandImage alt="" width={108} height={72} />
              <span className="ayer-wordmark"><BrandName /></span>
            </a>
          </div>
          <div>
            <h2>{copy.navigation}</h2>
            {primaryLinks.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </div>
          <div>
            <h2>{copy.resources}</h2>
            <a href="#floor-plans">{copy.floorPlans}</a>
            <a href="#property-hospitality">{copy.hospitality}</a>
            <Link href="/pms">{copy.pmsShowcase}</Link>
            <a href="#faq">{copy.faq}</a>
          </div>
          <div>
            <h2>{copy.contact}</h2>
            <a href="#enquiries">{copy.enquire}</a>
            <a href={`mailto:${enquiryEmail}`}>{enquiryEmail}</a>
            <a href={`tel:${officePhone}`}>+95 9 950 502 777</a>
            <a href={contactUrl}>skyhaven.com</a>
          </div>
        </div>
        <p className={`${styles.shell} ${styles.footerCopyright}`}>© {new Date().getFullYear()} <BrandName /></p>
      </footer>
    </div>
  );
}
