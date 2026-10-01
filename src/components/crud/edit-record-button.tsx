"use client";

import { useState } from "react";
import { Button, type ButtonProps } from "@mantine/core";
import type { ResourceRow } from "@/lib/client/use-resource";
import { ResourceFormModal } from "./resource-form-modal";

/** A button that opens the edit form for one record (used on detail pages). */
export function EditRecordButton({
  resource,
  row,
  children,
  ...props
}: ButtonProps & { resource: string; row: ResourceRow; children: React.ReactNode }) {
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button {...props} onClick={() => setOpened(true)}>
        {children}
      </Button>
      <ResourceFormModal resource={resource} opened={opened} onClose={() => setOpened(false)} row={row} />
    </>
  );
}
