"use client";

import Link from "next/link";
import { Button } from "@mantine/core";
import { VisitorPassCreate } from "@/components/visitor/visitor-pass-create";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { ApiError } from "@/lib/client/api";
import { useResourceItem } from "@/lib/client/use-resource";
import { visitorPassDraftFromRecord } from "@/lib/admin-ui/visitor-pass-create";
import styles from "./visitor-pass-create.module.css";

export function VisitorPassEditLoading() {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  return <div className={styles.root}><div className={styles.workspace}><div className={styles.heading}>
    <VisitorBreadcrumb items={[{ label: mm ? "ဧည့်သည်" : "Visitor", href: "/dashboard/overview/visitors" }, { label: mm ? "မှတ်ပုံတင်ခြင်း" : "Registration", href: "/dashboard/visitors/registration" }, { label: mm ? "ဝင်ခွင့် ပြင်ဆင်ရန်" : "Edit Visitor Pass" }]} />
    <h1>{mm ? "ဧည့်သည်ဝင်ခွင့် ပြင်ဆင်ရန်" : "Edit Visitor Pass"}</h1>
    <p role="status">{mm ? "အချက်အလက် ရယူနေသည်…" : "Loading visitor pass…"}</p>
  </div></div></div>;
}

export function VisitorPassEdit({ id, userId }: { id: string; userId: string }) {
  const { lang } = useTranslation();
  const { data, isLoading, error, refetch } = useResourceItem("visitor-passes", id);
  const mm = lang === "mm";
  if (isLoading) return <VisitorPassEditLoading />;
  if (!data) return <div role="alert">
    <p>{error instanceof ApiError && error.status === 404 ? (mm ? "ဝင်ခွင့်ကတ် မတွေ့ပါ။" : "Visitor pass not found.") : (mm ? "အချက်အလက် ရယူ၍မရပါ။" : "Could not load the visitor pass.")}</p>
    {!(error instanceof ApiError && error.status === 404) && <Button variant="default" onClick={() => void refetch()}>{mm ? "ထပ်စမ်းရန်" : "Try again"}</Button>}
    <Button component={Link} href="/dashboard/visitors/registration" variant="subtle">{mm ? "ပြန်သွားရန်" : "Back"}</Button>
  </div>;
  const initial = visitorPassDraftFromRecord(data._raw);
  return <VisitorPassCreate key={id} userId={userId} edit={{ id, initial, code: data.code, gateManaged: Boolean(data.doorQr) && !data.hikPersonManaged }} />;
}
