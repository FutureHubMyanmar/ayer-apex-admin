"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ActionIcon, Badge, Box, Button, Grid, Group, Modal, Paper, ScrollArea, Stack, Table, Tabs, Text, Title } from "@mantine/core";
import { IconArrowRight, IconBuildingSkyscraper, IconChevronLeft, IconCube, IconEdit, IconView360 } from "@tabler/icons-react";
import { EditRecordButton } from "@/components/crud/edit-record-button";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useRecordActions } from "@/components/crud/record-actions";
import { useResourceItem, useResourceList, type ResourceRow } from "@/lib/client/use-resource";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import { AdminModal } from "@/components/admin-ui/admin-modal";

const PanoramaViewer = dynamic(() => import("@/components/three/panorama-viewer"), { ssr: false });

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return <Group align="flex-start" gap="sm" wrap="nowrap"><Text fz="sm" c="gray.6" fw={500} w={150} style={{ flexShrink: 0, lineHeight: 1.55 }}>{label}</Text><Box fz="sm" c="dark.7" style={{ lineHeight: 1.55, overflowWrap: "anywhere" }}>{value ?? "—"}</Box></Group>;
}

export default function BuildingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: item, isLoading } = useResourceItem("buildings", id);
  const floors = useResourceList("floors", { buildingId: id }, !!id);
  const units = useResourceList("units", { buildingId: id }, !!id);
  const panoramas = useResourceList("panoramas", { buildingId: id }, !!id);
  const { update, busy } = useRecordActions("buildings", id);
  const [viewing, setViewing] = useState<ResourceRow | null>(null);

  if (isLoading) return <DetailLoader />;
  if (!item) return <Text p="md">Building could not be loaded.</Text>;

  return (
    <Stack gap="lg" maw={1440} mx="auto">
      <VisitorBreadcrumb items={[{ label: "Property", href: "/dashboard/overview/property" }, { label: "Buildings", href: "/dashboard/buildings" }, { label: item.code ?? "Details" }]} />
      <Group justify="space-between" align="flex-start">
        <Group align="flex-start" gap="sm">
          <ActionIcon component={Link} href="/dashboard/buildings" variant="subtle" color="gray" aria-label="Back to buildings"><IconChevronLeft size={20} /></ActionIcon>
          <Box><Title order={1} mt={4}>{item.name}</Title><Text size="sm" c="dimmed">Building record and related property details</Text></Box>
        </Group>
        <Group gap="xs">
          <EditRecordButton resource="buildings" row={item} variant="light" color="#b0163f" leftSection={<IconEdit size={16} />}>Edit Building</EditRecordButton>
          <Button component={Link} href={`/dashboard/3d-view?building=${id}`} color="#014F86" leftSection={<IconCube size={16} />}>3D View</Button>
        </Group>
      </Group>

      <SectionCard title="Building Information" variant="detail" icon={<IconBuildingSkyscraper size={18} />} iconTone="pink">
        <Group justify="space-between" align="flex-start" mb="xl">
          <Group gap="md"><Box p="sm" bg="blue.0" c="blue.8" style={{ borderRadius: 10 }}><IconBuildingSkyscraper size={30} /></Box><Box><Text size="xs" fw={600}>BUILDING RECORD · {item.code}</Text><Title order={2} fw={600}>{item.name}</Title></Box></Group>
        </Group>
        <Grid gutter="xl" mb={40}>
          <Grid.Col span={{ base: 12, md: 6 }}><Stack gap="sm">
            <Field label="Building Code" value={item.code} />
            <Field label="Address" value={item.address} />
            <Field label="Construction Year" value={item.constructionYear} />
            <Field label="Building Manager" value={item.manager} />
            <Field label="Status" value={<Badge color={item.status === "Active" ? "green" : item.status === "Under Maintenance" ? "orange" : "gray"} variant="light">{item.status}</Badge>} />
          </Stack></Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}><Stack gap="sm">
            <Field label="Total Floors" value={item.floors} />
            <Field label="Total Units" value={item.units} />
            <Group gap="xs" mt="xs">
              {item.status === "Active" ? <Button size="xs" variant="light" color="orange" loading={busy === "Under Maintenance"} onClick={() => update({ status: "Under Maintenance" }, { confirm: "Mark this building as under maintenance?" })}>Set Under Maintenance</Button> : <Button size="xs" variant="light" color="green" loading={busy === "Active"} onClick={() => update({ status: "Active" })}>Mark as Active</Button>}
              <Button component={Link} href={`/dashboard/3d-view/editor?building=${id}`} size="xs" variant="subtle">Floor Plan</Button>
            </Group>
          </Stack></Grid.Col>
        </Grid>
              <Group justify="space-between" mb="sm"><Box><Title order={4}>Related information</Title><Text size="sm">Select a tab to explore records connected to this building.</Text></Box></Group>
              <Tabs defaultValue="floors" variant="outline" radius={0} color="blue" styles={{
                list: { borderBottomColor: "#d5dce3" },
                tab: { fontSize: "var(--mantine-font-size-sm)", fontWeight: 500, padding: "9px 16px" },
                panel: { minHeight: 140 },
              }}>
                <Tabs.List>
                  <Tabs.Tab value="floors">Floors ({item.floors})</Tabs.Tab>
                  <Tabs.Tab value="units">Units ({item.units})</Tabs.Tab>
                  <Tabs.Tab value="tours">360° Views ({panoramas.isLoading || panoramas.isError ? "—" : panoramas.rows.length})</Tabs.Tab>
                </Tabs.List>
                <Tabs.Panel value="floors" pt="md">
                  <Group justify="space-between" mb="sm"><Text size="sm">Floors assigned to this building</Text><Button component={Link} href="/dashboard/floors" variant="subtle" size="xs" rightSection={<IconArrowRight size={14} />}>All floors</Button></Group>
                  {floors.isLoading ? <Text size="sm">Loading floors...</Text> : floors.isError ? <Text c="red" size="sm">Could not load floors.</Text> : floors.rows.length === 0 ? <Text size="sm">No floors are linked to this building.</Text> : <ScrollArea><Table verticalSpacing="sm" highlightOnHover><Table.Thead><Table.Tr><Table.Th>Floor</Table.Th><Table.Th>Level</Table.Th><Table.Th>Type</Table.Th><Table.Th>Units</Table.Th></Table.Tr></Table.Thead><Table.Tbody>{floors.rows.map((floor) => <Table.Tr key={floor.id}><Table.Td><Text component={Link} href={`/dashboard/floors/${floor.id}`} c="blue" size="sm" fw={500}>{floor.floor}</Text></Table.Td><Table.Td>{floor.level}</Table.Td><Table.Td>{floor.type}</Table.Td><Table.Td>{floor.units}</Table.Td></Table.Tr>)}</Table.Tbody></Table></ScrollArea>}
                </Tabs.Panel>
                <Tabs.Panel value="units" pt="md">
                  <Group justify="space-between" mb="sm"><Text size="sm">Units assigned to this building</Text><Button component={Link} href="/dashboard/units" variant="subtle" size="xs" rightSection={<IconArrowRight size={14} />}>All units</Button></Group>
                  {units.isLoading ? <Text size="sm">Loading units...</Text> : units.isError ? <Text c="red" size="sm">Could not load units.</Text> : units.rows.length === 0 ? <Text size="sm">No units are linked to this building.</Text> : <ScrollArea><Table verticalSpacing="sm" highlightOnHover><Table.Thead><Table.Tr><Table.Th>Unit</Table.Th><Table.Th>Floor</Table.Th><Table.Th>Type</Table.Th><Table.Th>Status</Table.Th></Table.Tr></Table.Thead><Table.Tbody>{units.rows.map((unit) => <Table.Tr key={unit.id}><Table.Td><Text component={Link} href={`/dashboard/units/${unit.id}`} c="blue" size="sm" fw={500}>{unit.unitNumber}</Text></Table.Td><Table.Td>{unit.floorName}</Table.Td><Table.Td>{unit.type}</Table.Td><Table.Td><Badge variant="light" color={unit.color}>{unit.status}</Badge></Table.Td></Table.Tr>)}</Table.Tbody></Table></ScrollArea>}
                </Tabs.Panel>
                <Tabs.Panel value="tours" pt="md">
                  <Text size="sm" mb="sm">Open a panoramic photo to look around, or manage all photos.</Text>
                  {panoramas.isLoading ? <Text size="sm">Loading 360° photos...</Text> : panoramas.isError ? <Text c="red" size="sm">Could not load 360° photos.</Text> : panoramas.rows.length === 0 ? <Text size="sm">No 360° photos are linked to this building. Add one from 360° Tours.</Text> : <Stack gap="xs">{panoramas.rows.map((panorama) => <Group key={panorama.id} justify="space-between" p="sm" style={{ border: "1px solid #e9ecef", borderRadius: 8 }}><Box><Text size="sm" fw={600}>{panorama.title}</Text><Text size="xs">{panorama.unit !== "-" ? `Unit ${panorama.unit}` : "Building"}</Text></Box><Button size="xs" variant="light" color="teal" leftSection={<IconView360 size={16} />} disabled={!panorama.imageUrl} onClick={() => setViewing(panorama)}>View 360°</Button></Group>)}</Stack>}
                  <Button component={Link} href="/dashboard/3d-view/tours" variant="subtle" size="xs" mt="md">Manage 360° Photos</Button>
                </Tabs.Panel>
              </Tabs>
      </SectionCard>
      <AdminModal opened={!!viewing} onClose={() => setViewing(null)} title={viewing?.title ?? "360° View"} size="90%">{viewing?.imageUrl && <PanoramaViewer url={viewing.imageUrl} height="70vh" />}</AdminModal>
    </Stack>
  );
}
