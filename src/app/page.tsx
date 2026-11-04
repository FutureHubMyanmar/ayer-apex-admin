"use client";

import {
  Container,
  Title,
  Text,
  Button,
  Group,
  SimpleGrid,
  Card,
  Image,
  Badge,
  Stack,
  Box,
  Overlay,
  ThemeIcon,
  Paper,
  Divider,
} from "@mantine/core";
import { 
  IconCalendar, 
  IconArrowRight, 
  IconMapPin, 
  IconShieldCheck, 
  IconTools, 
  IconCreditCard, 
  IconSpeakerphone,
  IconUsers,
  IconBuildingCommunity,
  IconBolt,
} from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { useEffect, useState } from "react";
import classes from "./home.module.css";
import { landingContent } from "@/lib/landing-content";

const amenities = [
  {
    title: "Property & Unit Management", mmTitle: "အိမ်ရာနှင့် အခန်းစီမံခန့်ခွဲရေး",
    description: landingContent.en.modules[0].description, mmDescription: landingContent.mm.modules[0].description,
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=1200&auto=format&fit=crop",
  },
  {
    title: "Office & Company Tenancy", mmTitle: "ရုံးခန်းနှင့် ကုမ္ပဏီငှားရမ်းမှု",
    description: "Manage office tenancy, company relationships and agreed recurring charges.",
    mmDescription: "ရုံးခန်းငှားရမ်းမှု၊ ကုမ္ပဏီဆက်နွယ်ချက်နှင့် သဘောတူထားသော ပုံမှန်ကျသင့်ငွေများကို စီမံခြင်း။",
    image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=800&q=80",
  },
  {
    title: "Facility Reservations", mmTitle: "နေရာနှင့် အဆောက်အအုံ Booking",
    description: "Availability calendars, time slots, prices, deposits and approvals for meeting rooms, ballrooms and approved facilities.",
    mmDescription: "အစည်းအဝေးခန်း၊ ballroom နှင့် ခွင့်ပြုထားသော နေရာများအတွက် ပြက္ခဒိန်၊ အချိန်၊ ဈေးနှုန်း၊ စပေါ်ငွေနှင့် အတည်ပြုမှု။",
    image: "https://images.unsplash.com/photo-1519567241046-7f570eee3ce6?q=80&w=1200&auto=format&fit=crop",
  },
  {
    title: "Customer Services", mmTitle: "သုံးစွဲသူ ဝန်ဆောင်မှုများ",
    description: "Visitor invitations, service requests, notices, bookings and billing through the Consumer App.",
    mmDescription: "Consumer App မှ ဧည့်သည်ဖိတ်ကြားမှု၊ ဝန်ဆောင်မှုတောင်းဆိုမှု၊ ကြေညာချက်၊ booking နှင့် ငွေတောင်းခံမှုများ။",
    image: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1200&auto=format&fit=crop",
  },
  {
    title: "Serviced Accommodation", mmTitle: "ဝန်ဆောင်မှုပါ တိုက်ခန်းနှင့် တည်းခိုမှု",
    description: landingContent.en.modules[1].description, mmDescription: landingContent.mm.modules[1].description,
    image: "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?q=80&w=800&q=80",
  },
  {
    title: "Maintenance & Housekeeping", mmTitle: "ပြုပြင်ထိန်းသိမ်းရေးနှင့် သန့်ရှင်းရေး",
    description: landingContent.en.modules[3].description, mmDescription: landingContent.mm.modules[3].description,
    image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=800&q=80",
  },
];

const componentIcons = [IconBuildingCommunity, IconUsers, IconTools, IconShieldCheck];
const moduleIcons = [IconBuildingCommunity, IconCalendar, IconUsers, IconTools, IconCreditCard, IconShieldCheck, IconSpeakerphone, IconUsers];
const features = landingContent.en.components.map((component, index) => ({
  title: component.title, description: component.description,
  mmTitle: landingContent.mm.components[index].title,
  mmDescription: landingContent.mm.components[index].description,
  icon: componentIcons[index], color: ["blue", "orange", "green", "grape"][index],
}));

const stats = [
  { label: "Solution Components", mmLabel: "စနစ်အစိတ်အပိုင်းများ", value: "4", icon: IconBuildingCommunity },
  { label: "Mobile Applications", mmLabel: "Mobile Application များ", value: "2", icon: IconUsers },
  { label: "Shared Platform", mmLabel: "မျှဝေသုံးစနစ်", value: "1", icon: IconShieldCheck },
];

const sectionTranslations = (content: typeof landingContent.en, mm: boolean) => ({
  hero: {
    title: "Sky Haven Smart Solution", subtitle: content.description,
    cta: content.open, amenitiesBtn: content.explore,
  },
  features: { badge: content.nav[0], title: content.platformTitle, subtitle: content.platformDescription },
  amenities: {
    badge: mm ? "အိမ်ရာနှင့် ဝန်ဆောင်မှုများ" : "PROPERTY & HOSPITALITY",
    title: mm ? "နေရာတိုင်းအတွက် ပေါင်းစည်းထားသော ဝန်ဆောင်မှုများ" : "Connected Spaces & Services",
    subtitle: content.capabilitiesDescription,
  },
  testimonials: { badge: content.nav[2], title: content.workflowsTitle },
});
const translations = {
  en: sectionTranslations(landingContent.en, false),
  mm: sectionTranslations(landingContent.mm, true),
};

export default function HomePage() {
  const { lang } = useTranslation();
  const t = translations[lang] || translations.en;
  const solution = landingContent[lang];

  // Reveal hooks for each section
  const [scrolled, setScrolled] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  const heroSlides = [
    {
      image: "https://images.unsplash.com/photo-1519567241046-7f570eee3ce6?q=80&w=2070&auto=format&fit=crop",
      title: t.hero.title,
      subtitle: t.hero.subtitle
    },
    {
      image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=2070&auto=format&fit=crop",
      title: lang === 'mm' ? "အိမ်ရာနှင့် ဧည့်ဝတ်ဝန်ဆောင်မှု စီမံခန့်ခွဲရေး" : "Property & Hospitality Management",
      subtitle: solution.capabilitiesDescription
    },
    {
      image: "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?q=80&w=2070&auto=format&fit=crop",
      title: lang === 'mm' ? "စမတ်အခန်း ထိန်းချုပ်မှု" : "Authorised Smart-Room Control",
      subtitle: solution.modules[5].description
    },
    {
      image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=2070&auto=format&fit=crop",
      title: lang === 'mm' ? "ချိတ်ဆက်ထားသော ဝန်ဆောင်မှုအဖွဲ့များ" : "Connected Customer & Service Teams",
      subtitle: solution.workflowsDescription
    }
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);


  

  return (
    <Box component="main" style={{ overflowX: 'hidden', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header / Navigation */}
      <Box 
        component="header" 
        pos="fixed" 
        top={0} 
        left={0} 
        right={0} 
        style={{ 
          zIndex: 100, 
          background: scrolled ? 'rgba(255, 255, 255, 0.95)' : 'transparent', 
          backdropFilter: scrolled ? 'blur(10px)' : 'none',
          borderBottom: scrolled ? '1px solid rgba(0,0,0,0.05)' : 'none',
          transition: 'all 0.3s ease'
        }}
        py={scrolled ? "xs" : "md"}
      >
        <Container size="lg">
          <Group justify="space-between">
            <Group gap="sm">
              <Image 
                src="/sh.png" 
                alt="Logo" 
                h={scrolled ? 30 : 35} 
                w="auto" 
                style={{ 
                  filter: scrolled ? 'none' : 'brightness(0) invert(1)',
                  transition: 'all 0.3s ease'
                }} 
              />
              <Title 
                order={3} 
                size="h4" 
                fw={700} 
                c={scrolled ? "#014F86" : "white"}
                style={{ transition: 'color 0.3s ease' }}
              >
                Sky Haven
              </Title>
            </Group>
            <Group gap="xl" visibleFrom="sm">
              <Text 
                component={Link} 
                href="#capabilities" 
                fw={600} 
                size="sm" 
                c={scrolled ? "gray.7" : "gray.1"} 
                style={{ cursor: 'pointer', transition: 'color 0.3s ease' }}
              >
                {solution.nav[1]}
              </Text>
              <Text 
                component={Link} 
                href="#amenities" 
                fw={600} 
                size="sm" 
                c={scrolled ? "gray.7" : "gray.1"} 
                style={{ cursor: 'pointer', transition: 'color 0.3s ease' }}
              >
                {lang === 'mm' ? "အိမ်ရာနှင့် ဝန်ဆောင်မှုများ" : "Spaces & Services"}
              </Text>
              <Text 
                component={Link} 
                href="/login" 
                fw={600} 
                size="sm" 
                c={scrolled ? "gray.7" : "gray.1"}
                style={{ transition: 'color 0.3s ease' }}
              >
                {solution.signIn}
              </Text>
            </Group>
          </Group>
        </Container>
      </Box>

      {/* Hero Section */}
      <Box 
        pos="relative"
        className={classes.heroSection}
        bg="#012a4a"
        style={{ overflow: 'hidden', display: 'flex' }}
      >
        {heroSlides.map((slide, index) => (
          <Box
            key={index}
            className={classes.heroImage}
            pos="absolute"
            inset={0}
            style={{ 
              backgroundImage: `url("${slide.image}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              zIndex: 0,
              backgroundColor: '#012a4a',
              opacity: activeSlide === index ? 1 : 0,
              transition: 'opacity 1.5s ease-in-out',
              transform: activeSlide === index ? 'scale(1.05)' : 'scale(1)',
            }}
          />
        ))}
        
        <Overlay className={classes.heroOverlay} zIndex={1} />
        
        <Container size="lg" pos="relative" className={classes.heroContainer} style={{ zIndex: 2 }}>
          <Stack justify="center" gap="xl" maw={800} className={classes.heroContent} style={{ width: '100%' }}>
            <Badge variant="filled" size="lg" radius="xl" className={classes.heroBadge} leftSection={<IconBuildingCommunity size={15} />}>
              {lang === 'mm' ? 'စမတ်စီမံခန့်ခွဲရေးစနစ်' : 'SMART PROPERTY & HOSPITALITY'}
            </Badge>
            
            <Box className={classes.heroText}>
              <Title 
                order={1}
                c="white" 
                size="clamp(2.2rem, 4vw, 4.2rem)"
                className={classes.heroTitle}
                fw={700} 
                style={{ 
                  lineHeight: 1.1, 
                  letterSpacing: '-1px',
                  opacity: 1,
                  transition: 'all 0.5s ease'
                }}
              >
                {heroSlides[activeSlide].title}
              </Title>
              <Text 
                c="gray.1" 
                size="xl" 
                fw={400} 
                maw={600} 
                className={classes.heroDescription}
                mt={22}
                style={{ 
                  lineHeight: 1.6,
                  opacity: 1,
                  transition: 'all 0.5s ease'
                }}
              >
                {heroSlides[activeSlide].subtitle}
              </Text>
            </Box>

            <Group gap="md" className={classes.heroActions}>
              <Button 
                component={Link} 
                href="/login" 
                size="xl" 
                color="#014F86" 
                radius="md"
                px={40}
                className={classes.heroButton}
                rightSection={<IconArrowRight size={22} />}
                style={{ boxShadow: '0 8px 25px rgba(1, 79, 134, 0.4)' }}
              >
                {t.hero.cta}
              </Button>
              <Button 
                variant="white" 
                color="dark" 
                size="xl" 
                radius="md" 
                px={40}
                className={classes.heroButton}
                onClick={() => document.getElementById('amenities')?.scrollIntoView({ behavior: 'smooth' })}
              >
                {t.hero.amenitiesBtn}
              </Button>
            </Group>

            {/* Slide Indicators */}
            <Group gap="xs" className={classes.slideControls}>
              {heroSlides.map((_, index) => (
                <Box
                  component="button"
                  type="button"
                  aria-label={`Show slide ${index + 1}`}
                  aria-pressed={activeSlide === index}
                  key={index}
                  onClick={() => setActiveSlide(index)}
                  style={{
                    width: activeSlide === index ? 40 : 10,
                    height: 10,
                    border: 0,
                    padding: 0,
                    borderRadius: 5,
                    backgroundColor: activeSlide === index ? '#014F86' : 'rgba(255,255,255,0.5)',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                />
              ))}
            </Group>
          </Stack>
        </Container>
      </Box>

      {/* Stats Section */}
      <Box py={{ base: 28, md: 40 }} bg="white" id="stats" className={classes.statsSection}>
        <Container size="lg">
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing={30} className={classes.statsGrid}>
            {stats.map((stat, index) => (
              <Group key={index} wrap="nowrap" align="center" gap="xl">
                <ThemeIcon size={60} radius="md" color="#014F86" variant="light">
                  <stat.icon size={34} stroke={1.5} />
                </ThemeIcon>
                <div>
                  <Text size="xl" fw={700} style={{ fontSize: 32, lineHeight: 1 }}>{stat.value}</Text>
                  <Text size="sm" c="dimmed" fw={400} tt="uppercase" mt={4}>
                    {lang === 'mm' ? stat.mmLabel : stat.label}
                  </Text>
                </div>
              </Group>
            ))}
          </SimpleGrid>
        </Container>
      </Box>

      {/* Amenities Section */}
      <Box py={{ base: 60, md: 88 }} id="amenities" className={classes.featuresSection}>
        <Container size="lg">
          <Stack align="center" gap="xs" mb={50} className={classes.sectionHeading}>
            <Badge variant="outline" color="#014F86" size="lg" radius="sm">
              {t.amenities.badge}
            </Badge>
            <Title order={2} size={42} fw={700} ta="center">
              {t.amenities.title}
            </Title>
            <Text c="dimmed" size="lg" maw={600} ta="center">
              {t.amenities.subtitle}
            </Text>
          </Stack>

          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing={30}>
            {amenities.map((amenity, index) => (
              <Card key={index} radius="md" p={0} className={`${classes.featureCard} ${classes.imageCard}`} withBorder shadow="sm">
                <Box className={classes.imageFrame}>
                  <Image 
                    src={amenity.image} 
                    alt={amenity.title} 
                    className={classes.amenityImage}
                    h="100%"
                    fit="cover"
                    style={{ transition: 'transform 0.6s ease' }}
                  />
                </Box>
                <Box p="xl" className={classes.imageCardBody}>
                  <Text size="xs" c="#5788a8" fw={700} mb="sm">0{index + 1}</Text>
                  <Title order={3} size="h3" mb="xs" fw={600} className={classes.cardTitle}>
                    {lang === 'mm' ? amenity.mmTitle : amenity.title}
                  </Title>
                  <Text c="dimmed" size="sm" style={{ lineHeight: 1.85 }}>
                    {lang === 'mm' ? amenity.mmDescription : amenity.description}
                  </Text>
                </Box>
              </Card>
            ))}
          </SimpleGrid>
        </Container>
      </Box>

      {/* Features Section */}
      <Box py={{ base: 60, md: 88 }} id="features" bg="white">
        <Container size="lg">
          <Stack align="center" gap="xs" mb={60} className={classes.sectionHeading}>
            <Badge variant="outline" color="#014F86" size="lg" radius="sm">
              {t.features.badge}
            </Badge>
            <Title order={2} size={42} fw={700} ta="center">
              {t.features.title}
            </Title>
            <Text c="dimmed" size="lg" maw={600} ta="center">
              {t.features.subtitle}
            </Text>
          </Stack>

          <SimpleGrid cols={{ base: 1, md: 2, lg: 4 }} spacing={30}>
            {features.map((feature, index) => (
              <Paper key={index} p="xl" radius="md" withBorder className={`${classes.featureCard} ${classes.componentCard}`}>
                <Group justify="space-between" mb="xl">
                <ThemeIcon size={50} radius="md" color={feature.color} variant="light">
                  <feature.icon size={28} />
                </ThemeIcon>
                <Text size="sm" fw={700} c="#afc6d6">0{index + 1}</Text>
                </Group>
                <Title order={3} fz={19} fw={600} mb="sm" className={classes.cardTitle}>
                  {lang === 'mm' ? feature.mmTitle : feature.title}
                </Title>
                <Text size="sm" c="dimmed" style={{ lineHeight: 1.85 }}>
                  {lang === 'mm' ? feature.mmDescription : feature.description}
                </Text>
              </Paper>
            ))}
          </SimpleGrid>
        </Container>
      </Box>

      {/* Additional functional coverage, using the original feature-card style */}
      <Box py={{ base: 60, md: 88 }} id="capabilities" className={classes.featuresSection}>
        <Container size="lg">
          <Stack align="center" gap="xs" mb={60} className={classes.sectionHeading}>
            <Badge variant="outline" color="#014F86" size="lg" radius="sm">{solution.nav[1]}</Badge>
            <Title order={2} size={42} fw={700} ta="center">{solution.capabilitiesTitle}</Title>
            <Text c="dimmed" size="lg" maw={700} ta="center">{solution.capabilitiesDescription}</Text>
          </Stack>
          <SimpleGrid cols={{ base: 1, md: 2, lg: 4 }} spacing={30}>
            {solution.modules.map((module, index) => {
              const Icon = moduleIcons[index];
              return (
                <Paper key={module.title} p="xl" radius="md" withBorder className={`${classes.featureCard} ${classes.moduleCard}`}>
                  <ThemeIcon size={50} radius="md" color="blue" variant="light" mb="xl"><Icon size={28} /></ThemeIcon>
                  <Title order={3} fz={18} fw={600} mb="sm" className={classes.cardTitle}>{module.title}</Title>
                  <Text size="sm" c="dimmed" style={{ lineHeight: 1.85 }}>{module.description}</Text>
                </Paper>
              );
            })}
          </SimpleGrid>
        </Container>
      </Box>

      {/* Shared workflows in the original two-column paper-card layout */}
      <Box py={{ base: 60, md: 88 }} bg="white" id="workflows">
        <Container size="lg">
          <Stack align="center" gap="xs" mb={60} className={classes.sectionHeading}>
            <Badge variant="outline" color="#014F86" size="lg" radius="sm">{t.testimonials.badge}</Badge>
            <Title order={2} size={42} fw={700} ta="center">{t.testimonials.title}</Title>
          </Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={50}>
            {solution.journeys.map((item) => (
              <Paper key={item.title} p={{ base: 24, md: 32 }} radius="lg" withBorder shadow="sm" className={classes.workflowCard}>
                <Group mb="xl">
                  <ThemeIcon size={46} radius="md" color="blue" variant="light"><IconArrowRight size={24} /></ThemeIcon>
                  <Title order={3} fz={20} fw={600} className={classes.cardTitle}>{item.title}</Title>
                </Group>
                <ol className={classes.workflowSteps}>
                  {item.steps.map((step) => <li key={step}>{step}</li>)}
                </ol>
              </Paper>
            ))}
          </SimpleGrid>
        </Container>
      </Box>

      {/* Optional and external integration scope from specification v1.7 */}
      <Box py={{ base: 60, md: 88 }} className={classes.featuresSection} id="integrations">
        <Container size="lg">
          <Paper className={classes.evCallout} radius="lg" p={{ base: 24, md: 40 }} withBorder>
            <ThemeIcon size={64} radius="lg" color="teal" variant="light"><IconBolt size={34} stroke={1.5} /></ThemeIcon>
            <Stack align="flex-start" gap="sm">
              <Badge variant="light" color="teal" size="lg" radius="xl">{solution.optional}</Badge>
              <Title order={2} size="clamp(1.65rem, 3vw, 2.2rem)" fw={700} className={classes.cardTitle}>{solution.evTitle}</Title>
              <Text c="dimmed" size="md" style={{ lineHeight: 1.85 }}>{solution.evDescription}</Text>
              <Text c="dimmed" size="sm" style={{ lineHeight: 1.8 }}>{solution.evNote}</Text>
            </Stack>
          </Paper>
          <Stack align="center" gap="xs" mt={70} mb={40} className={classes.sectionHeading}>
            <Title order={2} size={36} fw={700} ta="center">{solution.scopeTitle}</Title>
            <Text c="dimmed" size="md" maw={800} ta="center">{solution.scopeDescription}</Text>
          </Stack>
          <SimpleGrid cols={{ base: 1, md: 3 }} spacing={30}>
            {solution.boundaries.map((boundary) => (
              <Paper key={boundary.title} p="xl" radius="md" withBorder className={`${classes.featureCard} ${classes.scopeCard}`}>
                <IconShieldCheck size={24} color="#23729c" style={{ marginBottom: 16 }} />
                <Title order={3} fz={18} fw={600} mb="sm" className={classes.cardTitle}>{boundary.title}</Title>
                <Text size="sm" c="dimmed" style={{ lineHeight: 1.85 }}>{boundary.description}</Text>
              </Paper>
            ))}
          </SimpleGrid>
        </Container>
      </Box>

      {/* Footer */}
      <Box component="footer" py={80} className={classes.classicFooter} c="white">
        <Container size="lg">
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing={50}>
            <Stack gap="md">
              <Group gap="sm">
                <Image src="/sh.png" alt="Logo" h={40} w="auto" style={{ filter: 'brightness(0) invert(1)' }} />
                <Title order={3} c="white" fw={700}>Sky Haven</Title>
              </Group>
              <Text c="gray.5" size="sm" maw={260}>
                {solution.footerDescription}
              </Text>
              <Group gap="xs" mt="md">
                <ThemeIcon size="lg" radius="xl" color="blue.8" variant="filled">
                  <IconMapPin size={18} />
                </ThemeIcon>
                <Text size="sm">Smart Solution</Text>
              </Group>
            </Stack>

            <Stack gap="md">
              <Text fw={600} size="lg">{lang === "mm" ? "လင့်ခ်များ" : "Quick Links"}</Text>
              <Text component={Link} href="#features" className={classes.footerLink} c="gray.5" size="sm">{solution.nav[0]}</Text>
              <Text component={Link} href="#amenities" className={classes.footerLink} c="gray.5" size="sm">{lang === "mm" ? "အိမ်ရာနှင့် ဝန်ဆောင်မှုများ" : "Spaces & Services"}</Text>
              <Text component={Link} href="/login" className={classes.footerLink} c="gray.5" size="sm">{solution.signIn}</Text>
              <Text component={Link} href="/dashboard" className={classes.footerLink} c="gray.5" size="sm">Management Portal</Text>
            </Stack>

            <Stack gap="md">
              <Text fw={600} size="lg">{solution.nav[3]}</Text>
              <Text component={Link} href="#integrations" className={classes.footerLink} c="gray.5" size="sm">{solution.evTitle}</Text>
              <Text component={Link} href="#integrations" className={classes.footerLink} c="gray.5" size="sm">{solution.scopeTitle}</Text>
            </Stack>

            <Stack gap="md">
              <Text fw={600} size="lg">{lang === "mm" ? "စီမံခန့်ခွဲရေးစနစ်" : "Management Portal"}</Text>
              <Text c="gray.5" size="sm">{solution.closingDescription}</Text>
              <Button component={Link} href="/login" color="#014F86" radius="md">{solution.signIn}</Button>
            </Stack>
          </SimpleGrid>

          <Divider my={40} color="gray.8" />
          
          <Group justify="space-between">
            <Text c="gray.6" size="xs">
              © 2026 Futurehub Myanmar. All rights reserved.
            </Text>
            <Group gap="xl">
              <Text component={Link} href="#workflows" c="gray.6" size="xs">{solution.nav[2]}</Text>
              <Text component={Link} href="#integrations" c="gray.6" size="xs">{solution.nav[3]}</Text>
            </Group>
          </Group>
        </Container>
      </Box>
    </Box>
  );
}
