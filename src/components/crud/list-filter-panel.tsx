"use client";

import { Box, Button, Group, type BoxProps } from "@mantine/core";
import { IconRefresh, IconRotate } from "@tabler/icons-react";
import { Fragment, useContext, useState, type ReactNode } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { usePathname } from "next/navigation";
import styles from "./resource-list-panel.module.css";
import { ResourceListFilterContext } from "./resource-list-context";

type ListFilterPanelProps = BoxProps & {
  children: ReactNode;
  onReset: () => void;
  compactReset?: boolean;
  inline?: boolean;
  resetUncontrolled?: boolean;
};

export function ListFilterPanel({
  children,
  onReset,
  compactReset,
  inline,
  resetUncontrolled,
  ...props
}: ListFilterPanelProps) {
  const { lang } = useTranslation();
  const pathname = usePathname();
  const filtersOpen = useContext(ResourceListFilterContext);
  const [revision, setRevision] = useState(0);
  const fullLabel = filtersOpen === null && !compactReset;
  const reset = (
    <Button
      className="dashboard-filter-reset-button"
      type="button"
      variant="filled"
      color="#b0163f"
      size="xs"
      radius="md"
      leftSection={fullLabel ? <IconRotate size={14} /> : <IconRefresh size={16} />}
      onClick={() => {
        onReset();
        if (resetUncontrolled) setRevision((current) => current + 1);
      }}
    >
      {fullLabel
        ? (lang === "mm" ? "စစ်ထုတ်မှုများ ပြန်ရှင်းရန်" : "Reset filters")
        : (lang === "mm" ? "ပြန်ရှင်းရန်" : "Reset")}
    </Button>
  );

  const panel = (
    <Box {...props} className={`dashboard-filter-panel${pathname.startsWith("/dashboard/visitors") ? "" : " visitor-list-filter"}`}>
      {inline ? (
        <Group justify="space-between" align="flex-end" wrap="nowrap" gap="xs">
          <Fragment key={revision}>{children}</Fragment>
          {reset}
        </Group>
      ) : (
        <>
          <Fragment key={revision}>{children}</Fragment>
          <Group className="dashboard-filter-reset" justify="flex-end">{reset}</Group>
        </>
      )}
    </Box>
  );
  if (filtersOpen === null && !compactReset) return panel;
  return <div className={compactReset ? styles.compactFilters : undefined} hidden={filtersOpen === false}>{panel}</div>;
}
