"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { BookFacilityButton } from "@/components/crud/book-facility-button";
import {  Title, Text, Stack, Paper, Group, ThemeIcon, Button, Divider , SimpleGrid, Badge, Box, Image, Container, Grid, Card } from "@mantine/core";
import { IconChevronLeft, IconInfoCircle, IconMapPin, IconClock, IconUsers, IconCalendarEvent, IconCheck, IconEdit } from "@tabler/icons-react";
import visitorStyles from "@/app/(dashboard)/dashboard/visitors/registration/[id]/visitor-pass-detail.module.css";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import { useParams } from "next/navigation";


export default function DetailPage() {
  const { mounted } = useTranslation();
  const params = useParams();
  const id = params.id as string;

  

  const { data: found, isLoading } = useResourceItem("facilities", id);
  const item: any = found;
  if (isLoading) return <DetailLoader />;

  return (
    <Stack gap="xl" style={{ maxWidth: 1200, margin: '0 auto' }}>
      <VisitorBreadcrumb items={[{ label: "Property", href: "/dashboard/overview/property" }, { label: "Facilities", href: "/dashboard/facilities" }, { label: "Details" }]} />
      <Group justify="space-between">
        <Button 
          component={Link} 
          href="/dashboard/facilities" 
          variant="subtle" 
          leftSection={<IconChevronLeft size={16} />}
          color="gray"
          px={0}
        >
          Back to Facilities
        </Button>
        {item && <Button component={Link} href={`/dashboard/facilities/${encodeURIComponent(id)}/edit`} className={visitorStyles.editButton} leftSection={<IconEdit size={16} />}>Edit Facility</Button>}
      </Group>

      <Box>
        {item ? (
          <Stack gap="xl">
            {/* Minimalist Hero Section */}
            <Paper radius="md" style={{ overflow: 'hidden', position: 'relative', height: 'clamp(180px, 24vw, 260px)' }}>
              <Image 
                src={item.image || "/images/photo-1545324418-cc1a3fa10c00.jpg"}
                alt={item.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <Box 
                style={{ 
                  position: 'absolute', 
                  inset: 0,
                  background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.4) 60%, rgba(0,0,0,0.8) 100%)' 
                }}
              />
              <Box 
                style={{ 
                  position: 'absolute', 
                  bottom: 0, 
                  left: 0, 
                  right: 0, 
                  padding: '24px'
                }}
              >
                <Badge color={item.color || 'blue'} size="lg" radius="sm" variant="filled" mb="md" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                  {item.status}
                </Badge>
                <Title order={2} c="white" style={{ fontSize: '3rem', fontWeight: 800, letterSpacing: '-1px' }}>
                  {item.name}
                </Title>
              </Box>
            </Paper>

            {/* Content Section */}
            <Grid gutter="xl">
              <Grid.Col span={{ base: 12, md: 8 }}>
                <Stack gap="xl">
                  <SectionCard title="About" variant="detail" icon={<IconInfoCircle size={18} />} iconTone="pink">
                    <Text size="lg" c="dimmed" lh={1.7}>
                      {item.description || "No description available for this facility."}
                    </Text>
                  </SectionCard>

                  <SectionCard title="Quick Facts" variant="detail" icon={<IconMapPin size={18} />} iconTone="blue">
                    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
                      <Group wrap="nowrap">
                        <ThemeIcon size={48} radius="md" variant="light" color="blue">
                          <IconMapPin size={24} stroke={1.5} />
                        </ThemeIcon>
                        <Box>
                          <Text size="xs" c="dimmed" tt="uppercase" fw={700} lts={1}>Location</Text>
                          <Text size="md" fw={500}>{item.location}</Text>
                        </Box>
                      </Group>

                      <Group wrap="nowrap">
                        <ThemeIcon size={48} radius="md" variant="light" color="teal">
                          <IconUsers size={24} stroke={1.5} />
                        </ThemeIcon>
                        <Box>
                          <Text size="xs" c="dimmed" tt="uppercase" fw={700} lts={1}>Capacity</Text>
                          <Text size="md" fw={500}>{item.capacity}</Text>
                        </Box>
                      </Group>

                      <Group wrap="nowrap">
                        <ThemeIcon size={48} radius="md" variant="light" color="orange">
                          <IconClock size={24} stroke={1.5} />
                        </ThemeIcon>
                        <Box>
                          <Text size="xs" c="dimmed" tt="uppercase" fw={700} lts={1}>Opening Hours</Text>
                          <Text size="md" fw={500}>{item.schedule}</Text>
                        </Box>
                      </Group>

                      <Group wrap="nowrap">
                        <ThemeIcon size={48} radius="md" variant="light" color="grape">
                          <IconCalendarEvent size={24} stroke={1.5} />
                        </ThemeIcon>
                        <Box>
                          <Text size="xs" c="dimmed" tt="uppercase" fw={700} lts={1}>Booking</Text>
                          <Text size="md" fw={500}>Required</Text>
                        </Box>
                      </Group>
                    </SimpleGrid>
                  </SectionCard>
                </Stack>
              </Grid.Col>

              <Grid.Col span={{ base: 12, md: 4 }}>
                <SectionCard title="Reserve a spot" variant="detail" icon={<IconCalendarEvent size={18} />} iconTone="pink">
                  <Text size="sm" c="dimmed" tt="uppercase" fw={700} lts={1} mb="xs">Ready to use?</Text>
                  <Text size="sm" c="dimmed" mb="xl">
                    Secure your time slot for {item.name}. Some facilities may require advance notice or carry a small maintenance fee.
                  </Text>
                  <BookFacilityButton name={item.name} fullWidth size="lg" radius="md" color="#b0163f" leftSection={<IconCheck size={20} />}>
                    Book Now
                  </BookFacilityButton>
                </SectionCard>
              </Grid.Col>
            </Grid>
          </Stack>
        ) : (
          <Paper p="xl" radius="xl" withBorder shadow="sm" style={{ backgroundColor: '#ffffff' }}>
            <Stack align="center" py="xl">
              <ThemeIcon size={80} radius="xl" color="gray" variant="light">
                <IconInfoCircle size={40} />
              </ThemeIcon>
              <Title order={3} mt="md">Facility Not Found</Title>
              <Text c="dimmed" ta="center" maw={400}>The facility you are looking for might have been removed or the ID is incorrect.</Text>
              <Button component={Link} href="/dashboard/facilities" variant="light" color="gray" mt="md">Return to Facilities</Button>
            </Stack>
          </Paper>
        )}
      </Box>
    </Stack>
  );
}
