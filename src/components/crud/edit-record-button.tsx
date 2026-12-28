"use client";

import { useState } from "react";
import { Button, type ButtonProps } from "@mantine/core";
import type { ResourceRow } from "@/lib/client/use-resource";
import { ResourceFormModal } from "./resource-form-modal";
import { visitorResourcePaths } from "./visitor-styled-resources";
import { usePathname, useRouter } from "next/navigation";
import { IconEdit } from "@tabler/icons-react";
import visitorStyles from "@/app/(dashboard)/dashboard/visitors/registration/[id]/visitor-pass-detail.module.css";

/** A button that opens the edit form for one record (used on detail pages). */
export function EditRecordButton({
  resource,
  row,
  children,
  className,
  leftSection,
  ...props
}: ButtonProps & { resource: string; row: ResourceRow; children: React.ReactNode }) {
  const [opened, setOpened] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  return (
    <>
      <Button data-page-action="edit" data-action-resource={resource} {...props} className={visitorResourcePaths[resource] ? [visitorStyles.editButton, className].filter(Boolean).join(" ") : className}
        leftSection={leftSection ?? (visitorResourcePaths[resource] ? <IconEdit size={16} aria-hidden="true" /> : undefined)} onClick={() => {
        const destination = visitorResourcePaths[resource];
        if (destination) router.push(`${destination.list}/${encodeURIComponent(row.id)}/edit`);
        else if (pathname.startsWith("/dashboard/visitors")) setOpened(true);
        else router.push(`/dashboard/resource-form/${encodeURIComponent(resource)}/${encodeURIComponent(row.id)}/edit?returnTo=${encodeURIComponent(pathname)}`);
      }}>
        {children}
      </Button>
      <ResourceFormModal resource={resource} opened={opened} onClose={() => setOpened(false)} row={row} />
    </>
  );
}
