"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

function BookingForm({ resource }: { resource: string }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const facility = params.get("book")?.trim();
  useEffect(() => {
    if (!facility) return;
    const remaining = new URLSearchParams(params.toString());
    remaining.delete("book");
    const returnTo = remaining.size ? `${pathname}?${remaining}` : pathname;
    const query = new URLSearchParams({ returnTo, room: facility });
    router.replace(`/dashboard/resource-form/${encodeURIComponent(resource)}/create?${query}`);
  }, [facility, params, pathname, resource, router]);
  return null;
}

export function BookingFromLink({ resource }: { resource: string }) {
  return <Suspense><BookingForm resource={resource} /></Suspense>;
}
