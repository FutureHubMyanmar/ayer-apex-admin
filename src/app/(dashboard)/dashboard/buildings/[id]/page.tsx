"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@mantine/core";
import { IconBuildingSkyscraper, IconChevronRight, IconCube, IconHome, IconStairs, IconView360 } from "@tabler/icons-react";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useRecordActions } from "@/components/crud/record-actions";
import { useResourceItem, useResourceList, type ResourceRow } from "@/lib/client/use-resource";
import { SectionCard } from "@/components/ui/section-card";
import { AdminModal } from "@/components/admin-ui/admin-modal";
import { Fields, PropertyDetail, PropertyLink, RelatedRecords, RoomGrid } from "@/components/property/property-detail";

const PanoramaViewer = dynamic(() => import("@/components/three/panorama-viewer"), { ssr: false });

export default function BuildingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState("floors");
  const [viewing, setViewing] = useState<ResourceRow | null>(null);
  const { data: item, isLoading, refetch, error } = useResourceItem("buildings", id);
  const units = useResourceList("units", { buildingId: id }, !!id);
  const { update, busy } = useRecordActions("buildings", id);
  if (isLoading) return <DetailLoader />;
  if (!item) return <RecordLoadPanel label="Building" list="/dashboard/buildings" error={error} retry={() => void refetch()} />;

  const count = (pattern: RegExp) => units.isLoading ? "…" : units.isError || units.rows.length < item.units
    ? "—" : units.rows.filter(row => pattern.test(row.status)).length;
  const active = item.status === "Active";
  return <PropertyDetail resource="buildings" item={item} label={item.name}
    subtitle={`${item.name} · ${item.code} · ${item.status}`}
    actions={<Button component={Link} href={`/dashboard/3d-view?building=${id}`} leftSection={<IconCube size={16} />}>3D View</Button>}
    cards={[
      { label: "Total Floors", value: item.floors },
      { label: "Total Units", value: item.units },
      { label: "Occupied", value: count(/^occupied$/i) },
      { label: "Vacant", value: count(/^(vacant|available)$/i) },
    ]}
    tab={tab} onChange={setTab} tabs={[
      { id: "floors", label: `Floors (${item.floors})` },
      { id: "units", label: `Units / Rooms (${item.units})` },
      { id: "tours", label: "360° Views" },
    ]}>
    {tab === "floors" && <>
      <SectionCard title="Building Information" variant="detail" icon={<IconBuildingSkyscraper size={18} />}
        actions={<Button data-page-action="edit" size="xs" variant="light" color={active ? "orange" : "green"} loading={!!busy}
          onClick={() => active ? update({ status: "Under Maintenance" }, { confirm: "Mark this building as under maintenance?" }) : update({ status: "Active" })}>
          {active ? "Set Under Maintenance" : "Mark as Active"}
        </Button>}>
        <Fields entries={[["Building Code", item.code], ["Address", item.address], ["Construction Year", item.constructionYear], ["Building Manager", item.manager]]} />
      </SectionCard>
      <RelatedRecords resource="floors" filters={{ buildingId: id }} title="Floors in this building" icon={<IconStairs size={18} />}
        actions={<Button data-page-action="edit" component={Link} href={`/dashboard/3d-view/editor?building=${id}`} size="xs" variant="subtle" color="apex"
          rightSection={<IconChevronRight size={14} aria-hidden />}>Floor Plan</Button>}
        columns={[
          ["floor", "Floor", row => <PropertyLink resource="floors" id={row.id} label={row.floor} />],
          ["level", "Level"], ["type", "Type"], ["units", "Units"], ["occupiedUnits", "Occupied"],
        ]} />
    </>}
    {tab === "units" && <SectionCard title="Units in this building" variant="detail" icon={<IconHome size={18} />}
      actions={<Button component={Link} href="/dashboard/units" variant="subtle" color="apex" size="xs">All units</Button>}>
      {units.isLoading ? "Loading units…" : units.isError ? <Button onClick={() => void units.refetch()}>Retry loading units</Button>
        : units.rows.length ? <RoomGrid units={units.rows} showFloor /> : "No units are assigned to this building."}
      {units.rows.length < item.units && units.rows.length >= 5000 && <p>Showing the first 5,000 units.</p>}
    </SectionCard>}
    {tab === "tours" && <RelatedRecords resource="panoramas" filters={{ buildingId: id }} title="360° Views" icon={<IconView360 size={18} />}
      actions={<Button component={Link} href="/dashboard/3d-view/tours" variant="subtle" size="xs" color="apex">Manage photos</Button>}
      columns={[["title", "Title"], ["unit", "Unit"], ["view", "Preview", row =>
        <Button size="xs" variant="light" color="apex" disabled={!row.imageUrl} onClick={() => setViewing(row)}>View 360°</Button>]]} />}
    <AdminModal opened={!!viewing} onClose={() => setViewing(null)} title={viewing?.title ?? "360° View"} size="90%">
      {viewing?.imageUrl && <PanoramaViewer url={viewing.imageUrl} height="70vh" />}
    </AdminModal>
  </PropertyDetail>;
}
