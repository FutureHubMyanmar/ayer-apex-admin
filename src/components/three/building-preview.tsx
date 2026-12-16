"use client";

import { useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { ActionIcon, Center, Group, Loader } from "@mantine/core";
import { useFullscreen } from "@mantine/hooks";
import { IconFocus2, IconMaximize, IconMinimize } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { STATUS_COLORS, type SceneData } from "./types";
import type { ModelMatch, SceneOptions } from "./building-scene";
import styles from "./unit-inspection.module.css";

const BuildingScene = dynamic(() => import("./building-scene"), {
  ssr: false,
  loading: () => <Center h="100%"><Loader color="#b0163f" /></Center>,
});

type Props = {
  data: SceneData;
  mode: SceneOptions["mode"];
  residenceDusk: boolean;
  showLabels?: boolean;
  onSelect: (id: string | null) => void;
  onModelMatch?: (match: ModelMatch) => void;
  children: ReactNode;
};

export function BuildingPreview({ data, mode, residenceDusk, showLabels = true, onSelect, onModelMatch, children }: Props) {
  const { lang } = useTranslation();
  const { ref, fullscreen, toggle } = useFullscreen<HTMLDivElement>();
  const [resetKey, setResetKey] = useState(0);
  // Leave room for the mode selector and the single-tower label gutter.
  const fitMargin = residenceDusk && !fullscreen ? (data.building.id === "all" ? 1.25 : 1.4) : undefined;
  const options = useMemo<SceneOptions>(() => ({
    mode, appearance: "daylight", floorFilter: null, explode: 0,
    visibleStatuses: Object.keys(STATUS_COLORS), showMarkers: false, showLabels,
    showHoverUnitNumber: false, autoRotate: false, ghostModel: true, showStatusGlazing: true,
  }), [mode, showLabels]);
  const fullLabel = lang === "mm" ? (fullscreen ? "မျက်နှာပြင်အပြည့်မှ ထွက်ရန်" : "မျက်နှာပြင်အပြည့်")
    : (fullscreen ? "Exit full screen" : "Full screen");
  return (
    <div ref={ref} className={`${styles.frame} ${styles.preview}`}>
      <div className={styles.daylightBackdrop} data-dusk={residenceDusk}>
        <BuildingScene data={data} options={options} residenceDusk={residenceDusk} fitMargin={fitMargin}
          selectedId={null} highlightIds={null} onSelect={onSelect} onModelMatch={onModelMatch} resetKey={resetKey} />
        {children}
        <Group gap={6} pos="absolute" bottom={10} left={10}>
          <ActionIcon variant="white" color="dark" aria-label={lang === "mm" ? "မူလမြင်ကွင်း" : "Reset view"}
            onClick={() => setResetKey((key) => key + 1)}><IconFocus2 size={18} /></ActionIcon>
          <ActionIcon variant="white" color="dark" aria-label={fullLabel} onClick={toggle}>
            {fullscreen ? <IconMinimize size={18} /> : <IconMaximize size={18} />}
          </ActionIcon>
        </Group>
      </div>
    </div>
  );
}
