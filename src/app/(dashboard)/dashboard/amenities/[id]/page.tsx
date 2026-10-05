"use client";

import { useState } from "react";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { BookFacilityButton } from "@/components/crud/book-facility-button";
import { ResourceFormModal } from "@/components/crud/resource-form-modal";
import { 
  Title, 
  Paper, 
  Group, 
  Button, 
  Badge, 
  Stack, 
  Text, 
  Image, 
  Container, 
  Grid, 
  ThemeIcon, 
  Divider, 
  Box,
  SimpleGrid,
  ActionIcon
} from "@mantine/core";
import { 
  IconArrowLeft, 
  IconUsers, 
  IconClock, 
  IconShieldCheck, 
  IconInfoCircle,
  IconMapPin,
  IconCalendarEvent,
  IconEdit
} from "@tabler/icons-react";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";


const translations = {
  en: {
    back: "Back to List",
    edit: "Edit Details",
    about: "About this Facility",
    rules: "Usage Rules",
    location: "Location",
    capacity: "Capacity",
    schedule: "Operating Hours",
    type: "Facility Type",
    bookBtn: "Check Availability",
    idLabel: "Amenity ID",
    amenityTitles: {
      "Swimming Pool": "Swimming Pool",
      "Gym Center": "Gym Center",
      "BBQ Area": "BBQ Area",
      "Function Hall": "Function Hall",
      "Karaoke Room": "Karaoke Room",
      "Sky Bar": "Sky Bar",
      "Children Playground": "Children Playground",
      "Futsal Court": "Futsal Court",
      "Reading Lounge": "Reading Lounge",
      "Cinema Room": "Cinema Room",
    },
  },
  mm: {
    back: "စာရင်းသို့ပြန်သွားရန်",
    edit: "ပြင်ဆင်ရန်",
    about: "ဝန်ဆောင်မှုအကြောင်း",
    rules: "စည်းကမ်းချက်များ",
    location: "တည်နေရာ",
    capacity: "ဆံ့ဝင်ဦးရေ",
    schedule: "ဖွင့်လှစ်ချိန်",
    type: "အမျိုးအစား",
    bookBtn: "ရရှိနိုင်မှုစစ်ဆေးရန်",
    idLabel: "ဝန်ဆောင်မှု ID",
    amenityTitles: {
      "Swimming Pool": "ရေကူးကန်",
      "Gym Center": "အားကစားခန်းမ",
      "BBQ Area": "အကင်စားသောက်ရန်နေရာ",
      "Function Hall": "အခမ်းအနားခန်းမ",
      "Karaoke Room": "ကာရာအိုကေခန်း",
      "Sky Bar": "Sky Bar",
      "Children Playground": "ကလေးကစားကွင်း",
      "Futsal Court": "ဖူဆယ်ကွင်း",
      "Reading Lounge": "စာဖတ်ခန်း",
      "Cinema Room": "ရုပ်ရှင်ခန်း",
    },
  }
};

export default function AmenityDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { lang, mounted } = useTranslation();
  
  
  
  const t = translations[lang as keyof typeof translations] || translations.en;
  
  const amenityId = Array.isArray(id) ? id[0] : id;
  const { data: found, isLoading } = useResourceItem("amenities", amenityId);
  const [editing, setEditing] = useState(false);
  if (isLoading) return <DetailLoader />;
  if (!found) return <Text ta="center" c="dimmed" py={80}>Amenity not found.</Text>;
  const data: any = {
    ...found,
    image: found.image || "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?q=80&w=2070&auto=format&fit=crop",
  };

  return (
    <Container size="xl" py="xl">
      <Stack gap="xl">
        {/* Header Actions */}
        <Group justify="space-between">
          <Button 
            variant="light" 
            color="gray" 
            leftSection={<IconArrowLeft size={18} />}
            onClick={() => router.back()}
            radius="md"
            size="md"
          >
            {t.back}
          </Button>
          <Button 
            variant="filled" 
            color="#014F86" 
            leftSection={<IconEdit size={18} />}
            radius="md"
            size="md"
            style={{ boxShadow: '0 4px 15px rgba(1, 79, 134, 0.25)' }}
            onClick={() => setEditing(true)}
          >
            {t.edit}
          </Button>
        </Group>
        <ResourceFormModal resource="amenities" opened={editing} onClose={() => setEditing(false)} row={found} />

        {/* Hero Section */}
        <Paper 
          radius="2rem" 
          shadow="xl" 
          style={{ 
            overflow: 'hidden', 
            position: 'relative',
            height: '500px',
            border: '8px solid white',
            boxShadow: '0 20px 40px rgba(0,0,0,0.1)'
          }}
        >
          <Image 
            src={data.image} 
            h="100%" 
            w="100%"
            alt={data.title}
            fallbackSrc="https://placehold.co/1200x500?text=Amenity+Image"
            style={{ objectFit: 'cover' }}
          />
          <Box 
            pos="absolute" 
            bottom={0} 
            left={0} 
            right={0} 
            p="3rem" 
            style={{ 
              background: 'linear-gradient(transparent, rgba(0,0,0,0.85))',
              color: 'white',
              backdropFilter: 'blur(2px)'
            }}
          >
            <Group justify="space-between" align="flex-end">
              <Stack gap="xs">
                <Badge 
                  color="blue.4" 
                  variant="filled" 
                  size="lg" 
                  radius="sm"
                  style={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}
                >
                  {t.idLabel}: {amenityId}
                </Badge>
                <Title order={2} c="#014F86" style={{ fontSize: '3.5rem', fontWeight: 900, letterSpacing: '-2px' }}>
                  {t.amenityTitles[data.title as keyof typeof t.amenityTitles] || data.title}
                </Title>
              </Stack>
              <BookFacilityButton
                name={data.title}
                size="xl" 
                color="white" 
                c="#014F86" 
                radius="md"
                style={{ 
                  boxShadow: '0 10px 20px rgba(0,0,0,0.2)',
                  fontWeight: 800
                }}
              >
                {t.bookBtn}
              </BookFacilityButton>
            </Group>
          </Box>
        </Paper>

        <Grid gutter={40}>
          {/* Main Info */}
          <Grid.Col span={{ base: 12, md: 8 }}>
            <Stack gap={40}>
              <Box>
                <Title order={2} c="#014F86" mb="xl" style={{ fontWeight: 800, letterSpacing: '-0.5px' }}>Amenities Details</Title>
                <Text size="xl" c="gray.7" style={{ lineHeight: 1.8, fontWeight: 500 }}>
                  {data.description}
                </Text>
              </Box>

              <Paper radius="md" p="xl" style={{ border: '1px solid #e9ecef', backgroundColor: '#fafafa' }}>
                <Title order={2} c="#014F86" mb="xl" style={{ fontWeight: 800, letterSpacing: '-0.5px' }}>{t.rules}</Title>
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl">
                  {data.rules.map((rule: any, index: number) => (
                    <Group key={index} gap="md" align="flex-start" wrap="nowrap">
                      <ThemeIcon color="green" variant="filled" size="sm" radius="xl" mt={4}>
                        <IconShieldCheck size={12} />
                      </ThemeIcon>
                      <Text size="md" fw={600} c="gray.8">{rule}</Text>
                    </Group>
                  ))}
                </SimpleGrid>
              </Paper>
            </Stack>
          </Grid.Col>

          {/* Side Info Cards */}
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Stack gap="xl">
              <Paper radius="md" p="xl" style={{ border: '1px solid #e9ecef', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                <Stack gap="xl">
                  <Group wrap="nowrap" gap="lg">
                    <ThemeIcon size={48} radius="lg" variant="light" color="blue">
                      <IconMapPin size={24} />
                    </ThemeIcon>
                    <Box>
                      <Text size="xs" c="dimmed" fw={800} tt="uppercase" lts={1}>{t.location}</Text>
                      <Text fw={700} size="lg">{data.location}</Text>
                    </Box>
                  </Group>

                  <Group wrap="nowrap" gap="lg">
                    <ThemeIcon size={48} radius="lg" variant="light" color="teal">
                      <IconClock size={24} />
                    </ThemeIcon>
                    <Box>
                      <Text size="xs" c="dimmed" fw={800} tt="uppercase" lts={1}>{t.schedule}</Text>
                      <Text fw={700} size="lg">{data.schedule}</Text>
                    </Box>
                  </Group>

                  <Group wrap="nowrap" gap="lg">
                    <ThemeIcon size={48} radius="lg" variant="light" color="orange">
                      <IconInfoCircle size={24} />
                    </ThemeIcon>
                    <Box>
                      <Text size="xs" c="dimmed" fw={800} tt="uppercase" lts={1}>{t.type}</Text>
                      <Text fw={700} size="lg">{data.type}</Text>
                    </Box>
                  </Group>
                </Stack>
              </Paper>

              <Paper radius="md" p="xl" style={{ backgroundColor: '#014F86', color: 'white' }}>
                <Stack gap="lg">
                  <Group gap="xs">
                    <IconUsers size={20} />
                    <Text fw={800} size="sm" tt="uppercase" lts={1}>{t.capacity}</Text>
                  </Group>
                  <Group justify="space-between" align="flex-end">
                    <Text size="xs" fw={500} opacity={0.8}>Max Occupancy</Text>
                    <Text fw={900} size="xl">{data.capacity}</Text>
                  </Group>
                  <Divider opacity={0.2} />
                  <Group justify="space-between">
                    <Text size="sm" fw={600}>Available Today</Text>
                    <Badge color="white" c="#014F86" fw={900}>High</Badge>
                  </Group>
                </Stack>
              </Paper>
            </Stack>
          </Grid.Col>
        </Grid>
      </Stack>
    </Container>
  );
}
