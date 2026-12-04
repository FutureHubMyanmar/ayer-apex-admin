"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ResourceFormModal } from "./resource-form-modal";

function BookingForm({ resource }: { resource: string }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const facility = params.get("book")?.trim();
  if (!facility) return null;

  const close = () => {
    const remaining = new URLSearchParams(params.toString());
    remaining.delete("book");
    router.replace(remaining.size ? `${pathname}?${remaining}` : pathname, { scroll: false });
  };

  return <ResourceFormModal key={facility} resource={resource} opened onClose={close}
    overrides={{ room: facility }} lockOverrides titleContext={facility} />;
}

export function BookingFromLink({ resource }: { resource: string }) {
  return <Suspense><BookingForm resource={resource} /></Suspense>;
}
