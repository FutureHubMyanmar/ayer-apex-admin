"use client";

import { SectionCard } from "@/components/ui/section-card";
import { useResourceItem, useResourceList } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useCrud } from "@/components/crud/use-crud";
import { useTranslation } from "@/hooks/useTranslation";
import { useParams } from "next/navigation";
import { firstOwnerMoveInDate } from "@/lib/owner-move-in";
import { unitDetailModelUrl } from "@/components/three/apartment-model";
import { isPenthouse } from "@/components/three/penthouse-plan";
import { PenthousePreview } from "@/components/three/penthouse-preview";
import { residencePlan } from "@/components/three/residence-plan";
import { ResidencePreview } from "@/components/three/residence-preview";
import { createInteriorPlan } from "@/components/three/unit-interior-plan";
import { useState } from "react";
import { Box, Button, Center, Loader, Stack, Text } from "@mantine/core";
import { IconBolt, IconCube, IconHome, IconReceipt, IconTools, IconUsers } from "@tabler/icons-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Fields, PropertyDetail, PropertyLink, RelatedRecords } from "@/components/property/property-detail";

const actionStyle = { variant: "light", color: "var(--ayer-accent)", c: "black" } as const;

const UnitInteriorPreview = dynamic(() => import("@/components/three/unit-interior-preview"), {
  ssr: false,
  loading: () => <Center h="100%"><Loader /></Center>,
});

export default function UnitDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState("overview");
  const { lang } = useTranslation();

  const { data: item, isLoading, isFetching, refetch } = useResourceItem("units", id);
  const residentForm = useCrud("residents", { unitId: id });
  const requestForm = useCrud("maintenance-requests", { unitId: id });
  const hasOwner = residentForm.rows.some((resident) => resident.residentType?.trim().toLowerCase() === "owner");
  const moveIns = useResourceList("move-requests", { unitId: id, type: "Move In", status: "Completed" }, hasOwner);
  if (isLoading) return <DetailLoader />;
  if (!item) return (
    <Stack align="center" py={80}>
      <Text c="dimmed">{lang === "mm" ? "အခန်းအချက်အလက်ကို ဖွင့်၍မရပါ။" : "Unable to load this unit."}</Text>
      <Button size="xs" {...actionStyle} loading={isFetching} onClick={() => void refetch()}>
        {lang === "mm" ? "ပြန်စမ်းရန်" : "Try again"}
      </Button>
    </Stack>
  );

  const firstMoveIn = firstOwnerMoveInDate(
    residentForm.rows.map(({ name, residentType, moveInDate, phone }) => ({ name, residentType, moveInDate, phone })),
    moveIns.rows.map(({ residentName, date, phone }) => ({ residentName, date, phone })),
  );
  const firstMoveInLabel = moveIns.isLoading ? "Loading…" : moveIns.isError ? "Unavailable" : firstMoveIn ?? "—";
  const modelUrl = unitDetailModelUrl(item.interiorModelUrl, item.floor, item.buildingApartmentModelUrl);
  const unit = {
    unitNumber: item.unitNumber, type: item.type, isOffice: item.isOffice ?? false,
  };
  const penthouse = isPenthouse(unit);
  const plan = residencePlan(unit, item.floor);

  const building = <PropertyLink resource="buildings" id={item._raw.buildingId} label={item.building} />;
  const floor = <PropertyLink resource="floors" id={item._raw.floorId} label={item.floorName} />;
  const filters = { unitId: id };
  const billing = <Button component={Link} href={`/dashboard/billing/invoice?unit=${encodeURIComponent(item.unitNumber)}`} {...actionStyle} size="xs">View Billing History</Button>;
  return <PropertyDetail resource="units" item={item} label={item.unitNumber}
    title={lang === "mm" ? "အခန်းအသေးစိတ်" : "Unit Details"}
    subtitle={<>{building} · {floor} · Unit {item.unitNumber} · {item.status}</>}
    actions={item.status === "Available"
      ? <Button data-page-action="create" data-action-resource="residents" onClick={() => residentForm.openCreate(filters)}>Assign Resident</Button>
      : <Button data-page-action="create" data-action-resource="maintenance-requests" onClick={() => requestForm.openCreate(filters)}>Request Maintenance</Button>}
    cards={[
      { label: "Floor Area", value: item.area },
      { label: "Bedrooms", value: item.bedrooms },
      { label: "Bathrooms", value: item.bathrooms },
      { label: "Monthly Fee", value: item.monthlyFee },
    ]}
    tab={tab} onChange={setTab} tabs={[
      { id: "overview", label: "Overview" }, { id: "residents", label: "Residents" },
      { id: "requests", label: "Service Requests History" }, { id: "visitors", label: "Visitor History" },
      { id: "invoices", label: "Invoices" }, { id: "utilities", label: "Utility Bills" },
    ]}>
    {tab === "overview" && <>
      <SectionCard title="Unit Specifications" variant="detail" icon={<IconHome size={18} />} actions={billing}>
        <Fields entries={[
          ["Unit Number", item.unitNumber], ["Unit Type", item.type], ["Building", building], ["Floor", floor],
          ["Resident / Tenant", item.resident], ["Current Resident Move-in Date", item.moveInDate],
          [hasOwner ? "Owner First Move-in Date" : "Status", hasOwner ? firstMoveInLabel : item.status],
        ]} />
      </SectionCard>
      {(penthouse || plan || modelUrl || item._raw.buildingId) &&
        <SectionCard title={(lang === "mm" ? "အခန်း 3D မြင်ကွင်း" : "3D Apartment View") + (plan ? " · " + plan.code : "")}
          variant="detail" icon={<IconCube size={18} />}
          actions={item._raw.buildingId && <Button data-page-action="edit" component={Link} {...actionStyle} size="xs"
            href={`/dashboard/3d-view/editor/unit-models?${new URLSearchParams({ building: item._raw.buildingId, unit: id })}`}>
            {lang === "mm" ? "အခန်း GLB သတ်မှတ်ရန်" : "Assign apartment GLB"}
          </Button>}>
          {penthouse || plan || modelUrl ? (
          <Box h={plan ? "clamp(500px, 65dvh, 700px)" : penthouse ? "clamp(388px, min(98vw, 60dvh), 680px)" : { base: 300, sm: 380 }}>
            {plan ? (
              <ResidencePreview dashboard key={id} sample={plan.sample} plan={plan} lang={lang} />
            ) : penthouse ? (
              <PenthousePreview dashboard key={id} lang={lang} />
            ) : (
              <UnitInteriorPreview
                plan={createInteriorPlan({ layout: null, bedrooms: item.bedrooms, bathrooms: item.bathrooms, type: item.type, isOffice: unit.isOffice })}
                modelUrl={modelUrl}
                lang={lang}
                view="3d"
              />
            )}
          </Box>
          ) : <p>No apartment model assigned.</p>}
        </SectionCard>}
    </>}
    {tab === "residents" && <RelatedRecords resource="residents" filters={filters} title="Residents" icon={<IconUsers size={18} />}
      columns={[["name", "Name", row => <PropertyLink resource="residents/directory" id={row.id} label={row.name} />],
        ["residentType", "Type"], ["moveInDate", "Move-in Date"], ["status", "Status"]]} />}
    {tab === "requests" && <RelatedRecords resource="maintenance-requests" filters={filters} title="Service Requests History" icon={<IconTools size={18} />}
      columns={[["date", "Date"], ["code", "Request", row => <PropertyLink resource="maintenance" id={row.id} label={row.code} />],
        ["category", "Category"], ["status", "Status"]]} />}
    {tab === "visitors" && <RelatedRecords resource="visitors" filters={filters} title="Visitor History" icon={<IconUsers size={18} />}
      columns={[["date", "Date"], ["name", "Visitor"], ["purpose", "Purpose"], ["status", "Status"]]} />}
    {tab === "invoices" && <RelatedRecords resource="invoices" filters={filters} title="Invoices" icon={<IconReceipt size={18} />} actions={billing}
      columns={[["code", "Invoice", row => <PropertyLink resource="billing/invoice" id={row.id} label={row.code} />],
        ["date", "Issued"], ["dueDate", "Due Date"], ["amount", "Amount"], ["balance", "Balance"], ["status", "Status"]]} />}
    {tab === "utilities" && <RelatedRecords resource="utility-bills" filters={filters} title="Utility Bills" icon={<IconBolt size={18} />}
      columns={[["month", "Month"], ["code", "Bill"], ["type", "Type"], ["amount", "Amount"], ["status", "Status"]]} />}
    {residentForm.modal}
    {requestForm.modal}
  </PropertyDetail>;
}
