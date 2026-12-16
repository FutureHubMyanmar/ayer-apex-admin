"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Button, Center, Group, Loader, SegmentedControl, Text } from "@mantine/core";
import { IconArrowLeft, IconArrowRight, IconCheck, IconPhoto, IconRefresh } from "@tabler/icons-react";
import { createInteriorPlan, type InteriorRoom } from "./unit-interior-plan";
import type { SceneUnit } from "./types";
import { isPenthouse } from "./penthouse-plan";
import { PenthousePreview } from "./penthouse-preview";
import { residencePlan } from "./residence-plan";
import { ResidencePreview } from "./residence-preview";
import styles from "./unit-inspection.module.css";

const UnitInteriorPreview = dynamic(() => import("./unit-interior-preview"), {
  ssr: false,
  loading: () => <Center h="100%"><Loader color="var(--explore-accent)" /></Center>,
});
const PanoramaViewer = dynamic(() => import("./panorama-viewer"), { ssr: false });

const labels = {
  en: {
    tower: "Back to tower", floorPlan: "3D floor plan", view: "Floor plan view",
    photo: "Photorealistic room view", records: "Unit information", reset: "Reset angle",
    beds: "Beds", baths: "Baths", area: "Sq ft", rooms: "Explore rooms", chooseRoom: "Choose a room",
    living: "Living & Kitchen", office: "Office", bedroom: "Bedroom", bathroom: "Bathroom",
    mainBedroom: "Primary Bedroom", mainBath: "Primary Bath", sample: "Illustrative interior",
    noPhoto: "No room photo is available.", uploaded: "Uploaded 360° photo",
  },
  mm: {
    tower: "တာဝါသို့ ပြန်ရန်", floorPlan: "3D ကြမ်းခင်းပုံ", view: "ကြမ်းခင်းပုံ မြင်ကွင်း",
    photo: "အခန်းဓာတ်ပုံ ကြည့်ရန်", records: "အခန်းအချက်အလက်", reset: "မူလ မြင်ကွင်း",
    beds: "အိပ်ခန်း", baths: "ရေချိုးခန်း", area: "စတုရန်းပေ", rooms: "အခန်းများ ကြည့်ရန်", chooseRoom: "အခန်းရွေးပါ",
    living: "ဧည့်ခန်းနှင့် မီးဖိုခန်း", office: "ရုံးခန်း", bedroom: "အိပ်ခန်း", bathroom: "ရေချိုးခန်း",
    mainBedroom: "ပင်မအိပ်ခန်း", mainBath: "ပင်မရေချိုးခန်း", sample: "အခန်းအတွင်းပိုင်း နမူနာပုံ",
    noPhoto: "ဤအခန်းအတွက် ဓာတ်ပုံ မရှိသေးပါ။", uploaded: "တင်ထားသော 360° ဓာတ်ပုံ",
  },
};

const sampleImages: Partial<Record<InteriorRoom["kind"], string>> = {
  living: "/room-views/living.jpg",
  bedroom: "/room-views/bedroom.jpg",
  bathroom: "/room-views/bathroom.jpg",
};

function roomLabel(room: InteriorRoom, lang: keyof typeof labels) {
  const text = labels[lang];
  if (room.kind === "living" || room.kind === "office") return text[room.kind];
  if (room.number === 1) return room.kind === "bedroom" ? text.mainBedroom : text.mainBath;
  return `${text[room.kind]} ${room.number}`;
}

const normalizeTitle = (title: string) => title.toLowerCase().replace(/[^a-z\d]+/g, " ").trim();

type ExplorerProps = {
  unit: SceneUnit;
  floor?: number;
  modelUrl?: string | null;
  lang: keyof typeof labels;
  photoOpen: boolean;
  onPhoto: () => void;
  onBackToPlan: () => void;
  onBackToTower: () => void;
  onShowInfo: () => void;
  fullscreenButton: React.ReactNode;
  unitActions: React.ReactNode;
};

export function UnitExplorer(props: ExplorerProps) {
  const { unit, lang, onBackToTower, onShowInfo } = props;
  const [showPresentation, setShowPresentation] = useState(true);
  const plan = residencePlan(unit, props.floor);
  if (!plan && !isPenthouse(unit)) return <ApartmentExplorer {...props} />;
  const text = labels[lang];
  if (!showPresentation) {
    return <ApartmentExplorer {...props} modelUrl={unit.interiorModelUrl} backToPresentation onBackToTower={() => {
      props.onBackToPlan();
      setShowPresentation(true);
    }} />;
  }
  return (
    <section className={styles.furnished} aria-label={text.floorPlan}>
      <Group className={styles.planControls} justify="space-between" gap="xs">
        <Button size="xs" className={styles.secondaryButton} onClick={onBackToTower} leftSection={<IconArrowLeft size={15} />}>{text.tower}</Button>
        <Text size="sm" fw={600}>{unit.unitNumber}{plan && ` · ${plan.code}`} · {unit.status}</Text>
        <Group gap="xs">
          {props.unitActions}
          {(!plan || unit.interiorModelUrl || unit.panoramas.length > 0) && (
            <Button size="xs" className={styles.secondaryButton} onClick={() => setShowPresentation(false)}>
              {plan ? (lang === "mm" ? "တင်ထားသောဖိုင်များ" : "Unit media") : (lang === "mm" ? "2D နှင့် ဓာတ်ပုံများ" : "2D & photos")}
            </Button>
          )}
          <Button size="xs" className={styles.primaryButton} onClick={onShowInfo}>{text.records}</Button>
          {props.fullscreenButton}
        </Group>
      </Group>
      {plan ? <ResidencePreview dashboard plan={plan} sample={plan.sample} lang={lang} /> : <PenthousePreview dashboard lang={lang} />}
    </section>
  );
}

function ApartmentExplorer({ unit, modelUrl, lang, photoOpen, onPhoto, onBackToPlan, onBackToTower, onShowInfo, backToPresentation, fullscreenButton, unitActions }: ExplorerProps & { backToPresentation?: boolean }) {
  const text = labels[lang];
  const backLabel = backToPresentation ? (lang === "mm" ? "အခန်းပုံစံသို့ ပြန်ရန်" : "Back to floor plan") : text.tower;
  const plan = useMemo(() => createInteriorPlan(unit), [unit]);
  const [roomId, setRoomId] = useState(plan.rooms[0].id);
  const [roomFocus, setRoomFocus] = useState<{ id: string } | null>(null);
  const [view, setView] = useState<"2d" | "3d">(backToPresentation && !modelUrl ? "2d" : "3d");
  const [reset, setReset] = useState(0);
  const selectRoom = (id: string) => {
    setRoomId(id);
    setRoomFocus({ id });
  };
  const resetAngle = () => {
    setRoomFocus(null);
    setReset((value) => value + 1);
  };
  const activeRoom = plan.rooms.find((room) => room.id === roomId) ?? plan.rooms[0];
  const label = roomLabel(activeRoom, lang);
  const englishRoom = normalizeTitle(roomLabel(activeRoom, "en"));
  const panorama = unit.panoramas.find(({ title }) => title === label || normalizeTitle(title) === englishRoom);
  const photo = sampleImages[activeRoom.kind];
  const location = [unit.buildingName, unit.floorName].filter(Boolean).join(" · ");
  const roomButtons = plan.rooms.map((room) => {
    const selected = room.id === activeRoom.id;
    return (
      <button key={room.id} type="button" aria-pressed={selected} onClick={() => selectRoom(room.id)}>
        {roomLabel(room, lang)}
        {!photoOpen && (selected ? <IconCheck size={16} aria-hidden="true" /> : <IconArrowRight size={14} aria-hidden="true" />)}
      </button>
    );
  });

  if (photoOpen) {
    return (
      <section className={styles.photoStage} aria-label={text.photo}>
        {panorama ? (
          <div className={styles.photoMedia}><PanoramaViewer key={panorama.id} url={panorama.imageUrl} height="100%" /></div>
        ) : photo ? (
          <img key={photo} className={styles.photoMedia} src={photo} alt={label} />
        ) : <Center className={styles.photoMedia} c="white">{text.noPhoto}</Center>}
        <div className={styles.photoTop}>
          <Button size="xs" className={styles.secondaryButton} onClick={onBackToPlan} leftSection={<IconArrowLeft size={15} />}>{text.floorPlan}</Button>
          <Button size="xs" className={styles.secondaryButton} onClick={onBackToTower}>{backLabel}</Button>
          {fullscreenButton}
        </div>
        <div className={styles.photoFooter}>
          <div>
            <Text className={styles.eyebrow}>{location} · {unit.unitNumber}</Text>
            <h3>{label}</h3>
            {(panorama || photo) && <Text size="xs">{panorama ? text.uploaded : text.sample}</Text>}
          </div>
          <div className={styles.photoRooms} aria-label={text.chooseRoom}>{roomButtons}</div>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.explorer} aria-label={text.floorPlan}>
      <div className={styles.planStage}>
        <Group justify="space-between" gap="xs" className={styles.planControls}>
          <Button size="xs" className={styles.secondaryButton} onClick={onBackToTower} leftSection={<IconArrowLeft size={15} />}>{backLabel}</Button>
          <Group gap="xs">
            <SegmentedControl size="xs" aria-label={text.view} value={view}
              classNames={{ root: styles.viewSwitch, label: styles.viewLabel }}
              data={[{ label: "2D", value: "2d" }, { label: "3D", value: "3d" }]}
              onChange={(value) => {
                if (value === "3d" && backToPresentation && !modelUrl) onBackToTower();
                else setView(value === "2d" ? "2d" : "3d");
              }} />
            {view === "3d" && <Button size="xs" className={styles.secondaryButton} onClick={resetAngle}
              leftSection={<IconRefresh size={15} />}>{text.reset}</Button>}
          </Group>
          {fullscreenButton}
        </Group>
        <div className={styles.planMedia}>
          <div className={styles.planRoomLabel} role="status">{label}</div>
          <UnitInteriorPreview key={reset} plan={plan} modelUrl={modelUrl} lang={lang} view={view}
            selectedRoom={activeRoom.id} focusLabel={label} roomFocus={roomFocus} onSelectRoom={selectRoom} />
        </div>
      </div>
      <aside className={styles.explorerPanel} aria-label={unit.unitNumber}>
        <Text className={styles.eyebrow}>{location}</Text>
        <h3>{unit.unitNumber}</h3>
        <Text size="sm" className={styles.muted}>{unit.type} · {unit.status}</Text>
        <dl className={styles.unitStats}>
          <div><dt>{text.beds}</dt><dd>{unit.bedrooms}</dd></div>
          <div><dt>{text.baths}</dt><dd>{unit.bathrooms}</dd></div>
          <div><dt>{text.area}</dt><dd>{unit.size?.toLocaleString() ?? "—"}</dd></div>
        </dl>
        <Text className={styles.eyebrow}>{text.rooms}</Text>
        <div className={styles.roomList} aria-label={text.chooseRoom}>{roomButtons}</div>
        <div className={styles.explorerActions}>
          {unitActions}
          <Button fullWidth className={styles.primaryButton} disabled={!panorama && !photo} onClick={onPhoto} leftSection={<IconPhoto size={16} />}>{text.photo}</Button>
          <Button fullWidth className={styles.secondaryButton} onClick={onShowInfo}>{text.records}</Button>
        </div>
      </aside>
    </section>
  );
}
