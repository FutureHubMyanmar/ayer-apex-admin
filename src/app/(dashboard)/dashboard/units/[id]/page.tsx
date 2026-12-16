"use client";

import { EditRecordButton } from "@/components/crud/edit-record-button";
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
import {
  Title, Text, Stack, Paper, Group, Badge, Button,
  Grid, Box, ActionIcon, Center, Loader
} from "@mantine/core";
import {
  IconChevronLeft,
  IconHome, IconUser, IconLayoutBoardSplit, IconBuilding, IconCalendarEvent
} from "@tabler/icons-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";

const actionStyle = { variant: "light", color: "#b0163f", c: "black" } as const;

const UnitInteriorPreview = dynamic(() => import("@/components/three/unit-interior-preview"), {
  ssr: false,
  loading: () => <Center h="100%"><Loader /></Center>,
});

export default function UnitDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const { lang } = useTranslation();

  const { data: item, isLoading, isFetching, refetch } = useResourceItem("units", id);
  const residentForm = useCrud("residents", { unitId: id });
  const requestForm = useCrud("maintenance-requests");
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
    unitNumber: item.unitNumber, type: item.type, isOffice: item._raw?.unitType?.isOffice ?? false,
  };
  const penthouse = isPenthouse(unit);
  const plan = residencePlan(unit, item.floor);

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'occupied': return 'teal';
      case 'available': return 'green';
      case 'maintenance': return 'orange';
      default: return 'gray';
    }
  };

  return (
    <Stack gap="xl" style={{ maxWidth: 1440, margin: '0 auto' }}>
      <VisitorBreadcrumb items={[{ label: lang === "mm" ? "အိမ်ခြံမြေ" : "Property", href: "/dashboard/overview/property" }, { label: lang === "mm" ? "ယူနစ်များ" : "Units", href: "/dashboard/units" }, { label: lang === "mm" ? "အသေးစိတ်" : "Details" }]} />
      {/* Header */}
      <Group justify="space-between" align="flex-start">
        <Stack gap={8}>
          <Group gap="sm">
            <ActionIcon
              component={Link}
              href="/dashboard/units"
              variant="subtle"
              color="gray"
              radius="xl"
            >
              <IconChevronLeft size={20} />
            </ActionIcon>
            <Title order={1}>
              {lang === "mm" ? "အခန်းအသေးစိတ်" : "Unit Details"}
            </Title>
          </Group>
          <Text c="dimmed" size="sm" ml={40}>
            {[item.building, item.floorName, item.unitNumber].filter((value) => value && value !== "-").join(" · ")}
          </Text>
        </Stack>

        <Group gap="sm">
          {item._raw.buildingId && (
            <Button component={Link} {...actionStyle}
              href={`/dashboard/3d-view/editor/unit-models?${new URLSearchParams({ building: item._raw.buildingId, unit: id })}`}>
              {lang === "mm" ? "အခန်း GLB သတ်မှတ်ရန်" : "Assign apartment GLB"}
            </Button>
          )}
        </Group>
      </Group>

      {/* Main Content */}
      <Grid gutter="xl">
        {/* Left Column: Status */}
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Stack gap="md">
            <Paper p="xl" radius="md" withBorder style={{ border: '1px solid #e2e2e2', backgroundColor: '#fff5f6' }}>
              <Stack align="center" gap="lg">
                <Box p="xl" bg="white" style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
                  <IconHome size={80} color="#b0163f" />
                </Box>

                <Stack gap={4} align="center">
                  <Badge
                    size="lg"
                    variant="filled"
                    color={getStatusColor(item.status)}
                    style={{ padding: '0 16px', height: 28, textTransform: 'uppercase', letterSpacing: 1 }}
                  >
                    {item.status}
                  </Badge>
                  <Text fw={700} size="xl" mt="xs" style={{ color: '#2C2E33' }}>Unit {item.code}</Text>
                  <Text c="dimmed" size="sm">{item.type}</Text>
                </Stack>
              </Stack>
            </Paper>

            <Paper p="md" radius="md" withBorder style={{ border: '1px solid #e2e2e2' }}>
              <Stack gap="sm">
                <Text fw={600} size="sm" c="dimmed" tt="uppercase">Quick Actions</Text>
                <EditRecordButton resource="units" row={item} {...actionStyle} fullWidth>Edit Unit Info</EditRecordButton>
                {item.status === 'Available' ? (
                  <Button {...actionStyle} fullWidth onClick={() => residentForm.openCreate({ unitId: id })}>Assign Resident</Button>
                ) : (
                  <Button {...actionStyle} fullWidth onClick={() => requestForm.openCreate({ unitId: id })}>Request Maintenance</Button>
                )}
                <Button component={Link} href={`/dashboard/billing/invoice?unit=${encodeURIComponent(item.unitNumber ?? "")}`} {...actionStyle} fullWidth>View Billing History</Button>
                {residentForm.modal}
                {requestForm.modal}
              </Stack>
            </Paper>
          </Stack>
        </Grid.Col>

        {/* Right Column: Details */}
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Stack gap="xl">
            {(penthouse || plan || modelUrl) && (
              <Paper p="md" radius="md" withBorder>
                <Title order={3} size="h4" mb="sm">
                  {lang === "mm" ? "အခန်း 3D မြင်ကွင်း" : "3D Apartment View"}
                  {plan && ` · ${plan.code}`}
                </Title>
                <Box h={plan ? "clamp(500px, 65dvh, 700px)" : penthouse ? "clamp(388px, min(98vw, 60dvh), 680px)" : { base: 300, sm: 380 }}>
                  {plan ? (
                    <ResidencePreview dashboard key={id} sample={plan.sample} plan={plan} lang={lang} />
                  ) : penthouse ? (
                    <PenthousePreview dashboard key={id} lang={lang} />
                  ) : (
                    <UnitInteriorPreview
                      plan={createInteriorPlan({ layout: null, bedrooms: item.bedrooms, bathrooms: item.bathrooms, type: item.type, isOffice: false })}
                      modelUrl={modelUrl}
                      lang={lang}
                      view="3d"
                    />
                  )}
                </Box>
              </Paper>
            )}
            {/* Stats Info Card */}
            <SectionCard title="Unit Specifications" variant="detail">

              <Grid gutter="xl">
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Stack gap={4}>
                    <Text c="dimmed" size="xs" fw={600} tt="uppercase">Floor Number</Text>
                    <Group gap="xs">
                      <IconLayoutBoardSplit size={14} color="gray" />
                      <Text fw={500} size="md" style={{ color: '#2C2E33' }}>
                        {item.floorName && item.floorName !== "-" ? item.floorName : item.floor !== "-" ? `Floor ${item.floor}` : "—"}
                      </Text>
                    </Group>
                  </Stack>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Stack gap={4}>
                    <Text c="dimmed" size="xs" fw={600} tt="uppercase">Unit Type</Text>
                    <Text fw={500} size="md" style={{ color: '#2C2E33' }}>{item.type}</Text>
                  </Stack>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Stack gap={4}>
                    <Text c="dimmed" size="xs" fw={600} tt="uppercase">Floor Area</Text>
                    <Text fw={500} size="md" style={{ color: '#2C2E33' }}>{item.area}</Text>
                  </Stack>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Stack gap={4}>
                    <Text c="dimmed" size="xs" fw={600} tt="uppercase">Resident / Tenant</Text>
                    <Group gap="xs">
                      <IconUser size={14} color="gray" />
                      <Text fw={500} size="md" style={{ color: '#2C2E33' }}>{item.resident}</Text>
                    </Group>
                  </Stack>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Stack gap={4}>
                    <Text c="dimmed" size="xs" fw={600} tt="uppercase">Tower</Text>
                    <Group gap="xs"><IconBuilding size={14} color="gray" /><Text fw={500}>{item.building}</Text></Group>
                  </Stack>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Stack gap={4}>
                    <Text c="dimmed" size="xs" fw={600} tt="uppercase">Current Resident Move-in Date</Text>
                    <Group gap="xs">
                      <IconCalendarEvent size={14} color="gray" />
                      <Text fw={500}>{item.moveInDate && item.moveInDate !== "-" ? item.moveInDate : "—"}</Text>
                    </Group>
                  </Stack>
                </Grid.Col>
                {hasOwner && (
                  <Grid.Col span={{ base: 12, sm: 6 }}>
                    <Stack gap={4}>
                      <Text c="dimmed" size="xs" fw={600} tt="uppercase">Owner First Move-in Date</Text>
                      <Group gap="xs"><IconCalendarEvent size={14} color="gray" /><Text fw={500}>{firstMoveInLabel}</Text></Group>
                    </Stack>
                  </Grid.Col>
                )}
              </Grid>
            </SectionCard>

            {/* Additional Info */}
            <SectionCard title="Description & Notes" variant="detail">
              <Text size="sm" style={{ color: '#495057' }}>
                This unit features an open-concept living area, modern kitchen appliances, and large windows with ample natural light. Utilities are metered separately.
              </Text>
            </SectionCard>

          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
