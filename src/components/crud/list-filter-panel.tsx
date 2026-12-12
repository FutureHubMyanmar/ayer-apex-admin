"use client";

import { Box, Button, Group, type BoxProps } from "@mantine/core";
import { IconRotate } from "@tabler/icons-react";
import { Fragment, useState, type ReactNode } from "react";
import { useTranslation } from "@/hooks/useTranslation";

type ListFilterPanelProps = BoxProps & {
  children: ReactNode;
  onReset: () => void;
  inline?: boolean;
  resetUncontrolled?: boolean;
};

export function ListFilterPanel({
  children,
  onReset,
  inline,
  resetUncontrolled,
  ...props
}: ListFilterPanelProps) {
  const { lang } = useTranslation();
  const [revision, setRevision] = useState(0);
  const reset = (
    <Button
      className="dashboard-filter-reset-button"
      type="button"
      variant="default"
      size="xs"
      radius="md"
      leftSection={<IconRotate size={14} />}
      onClick={() => {
        onReset();
        if (resetUncontrolled) setRevision((current) => current + 1);
      }}
    >
      {lang === "mm" ? "စစ်ထုတ်မှုများ ပြန်ရှင်းရန်" : "Reset filters"}
    </Button>
  );

  return (
    <Box {...props} className="dashboard-filter-panel">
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
}
