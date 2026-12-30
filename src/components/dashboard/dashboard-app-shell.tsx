"use client";
import { useBranding } from "@/components/branding";

import { AppShell, Group, NavLink, Text, Button, Menu, Box, Image, Stack, Avatar, Divider, Burger, FocusTrap } from "@mantine/core";
import { useDisclosure, useMediaQuery } from "@mantine/hooks";
import {
  IconCube,
  IconLayoutGrid,
  IconView360,
  IconPalette,
  IconUsers,
  IconBuilding,
  IconReceipt,
  IconTools,
  IconCalendar,
  IconCar,
  IconUser,
  IconChartBar,
  IconLogout,
  IconSettings,
  IconBell,
  IconUserCircle,
  IconChevronRight,
  IconCash,
  IconFileText,
  IconHome,
  IconDatabase,
  IconCreditCard,
  IconWallet,
  IconUsersGroup,
  IconUserPlus,
  IconAddressBook,
  IconFileInvoice,
  IconDroplet,
  IconWifi,
  IconDeviceTv,
  IconChargingPile,
  IconAlertTriangle,
  IconHistory,
  IconRotate2,
  IconReportMoney,
  IconChartPie,
  IconTicket,
  IconClipboardList,
  IconUserCog,
  IconCalendarStats,
  IconParkingCircle,
  IconId,
  IconUserCheck,
  IconDoorEnter,
  IconIdBadge,
  IconTruck,
  IconPool,
  IconBarbell,
  IconArmchair,
  IconMeat,
  IconGlassFull,
  IconMail,
  IconMessageReport,
  IconUserShield,
  IconBrush,
  IconClock,
  IconCalendarTime,
  IconCloudUpload,
  IconKey,
  IconLock,
  IconEye,
  IconBuildingSkyscraper,
  IconCoin,
  IconDeviceFloppy,
  IconCpu,
  IconSpeakerphone,
  IconX,
} from "@tabler/icons-react";
import { signOut } from "next-auth/react";
import { Session } from "next-auth";
import { usePathname } from "next/navigation";
import { isSidebarPathActive } from "@/lib/sidebar-active";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import classes from "./dashboard-app-shell.module.css";
import { canManageAquara } from "@/lib/aquara-permissions";
import { integrationsLink, vipVisitor } from "@/lib/menu-dashboards";
import { canReadServices, canManageServices } from "@/lib/service-permissions";
import { NotificationBell } from "./notification-bell";
import { APP_TIME_ZONE } from "@/lib/date-time";
import { LanguageFlag } from "./language-flag";
import { VisitorAppShell } from "./visitor-app-shell";
import { ModuleNavigation } from "./module-navigation";

function NavClock() {
  const [time, setTime] = useState<Date | null>(null);

  useEffect(() => {
    setTime(new Date());
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!time) return null;

  return (
    <Group gap="xs" visibleFrom="md" mr="sm">
      <IconClock size={20} color="black" />
      <Text size="md" fw={600} c="black">
        {time.toLocaleDateString('en-US', { timeZone: APP_TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric' })}{' | '}
        {time.toLocaleTimeString('en-US', { timeZone: APP_TIME_ZONE, hour: '2-digit', minute: '2-digit', second: '2-digit' })} MMT
      </Text>
    </Group>
  );
}

export function DashboardAppShell({
  dashboardsEnabled,
  showIntegrations,
  children,
  session,
}: {
  children: React.ReactNode;
  session: Session | null;
  dashboardsEnabled: boolean;
  showIntegrations: boolean;
}) {
  const pathname = usePathname();
  const can = (permission: string) => session?.user.permissions?.includes(permission) === true;
  const branding = useBranding();

  const [propertyOpened, setPropertyOpened] = useState(false);
  const [residentOpened, setResidentOpened] = useState(false);
  const [financeOpened, setFinanceOpened] = useState(false);
  const [operationsOpened, setOperationsOpened] = useState(false);
  const [parkingOpened, setParkingOpened] = useState(false);
  const [visitorOpened, setVisitorOpened] = useState(false);
  const [amenitiesOpened, setAmenitiesOpened] = useState(false);
  const [communicationOpened, setCommunicationOpened] = useState(false);
  const [staffOpened, setStaffOpened] = useState(false);
  const [adminOpened, setAdminOpened] = useState(false);
  const [reportsOpened, setReportsOpened] = useState(false);
  const [userManagementOpened, setUserManagementOpened] = useState(false);
  const [settingsOpened, setSettingsOpened] = useState(false);
  const [masterSettingOpened, setMasterSettingOpened] = useState(false);
  const { lang, setLang, mounted } = useTranslation();
  const [desktopOpened, { toggle: toggleDesktop }] = useDisclosure(true);
  const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] = useDisclosure(false);
  const isMobile = useMediaQuery('(max-width: 47.99em)');

  useEffect(() => {
    closeMobile();
  }, [pathname, closeMobile]);

  useEffect(() => {
    if (!mobileOpened || !isMobile) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMobile();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [mobileOpened, isMobile, closeMobile]);

  const languages = {
    en: { label: "English" },
    mm: { label: "Myanmar" },
  };

  const safeLang = (lang === "mm" ? "mm" : "en") as keyof typeof languages;

  const t = {
    en: {
      home: "Home",
      dashboard: "Dashboard",
      masterSetting: "Master Setting",
      propertyManagement: "Property",
      buildings: "Buildings / Towers",
      floors: "Floors",
      units: "Units / Rooms",
      unitTypes: "Unit Types",
      facilities: "Facilities / Common Areas",
      residentManagement: "Resident",
      owners: "Owners",
      tenants: "Tenants",
      familyMembers: "Family Members",
      moveInOut: "Move In / Move Out",
      residentDirectory: "Resident Directory",
      utilityBillsType: "Utility Bills Types",
      electricityMeter: "Electricity meter",
      requestType: "Request Types",
      billingFinance: "Billing & Finance",
      invoiceGeneration: "Invoice Generation",
      maintenanceFees: "Monthly Maintenance Fees",
      utilityBills: "Utility Bills",
      internetBills: "Internet Bills",
      entertainmentBills: "Entertainment Bills",
      evChargingBills: "EV Charging Bills",
      lateFees: "Late Fees / Penalties",
      paymentRecords: "Payment Records",
      refunds: "Refunds",
      expenseTracking: "Expense Tracking",
      maintenance: "Maintenance",
      requests: "Requests",
      preventiveSchedule: "Preventive Schedule",
      createTicket: "Create Ticket",
      workOrders: "Assign Tasks",
      technicianAssignment: "Technician Assignment",
      preventiveMaintenance: "Schedule Preventive Maintenance",
      complaintManagement: "Complaint",
      parkingManagement: "Parking",
      parkingSlots: "Parking Slots",
      vehicleRegistration: "Vehicle Registration",
      guestParking: "Guest Parking",
      parkingFees: "Parking Fees",
      visitorManagement: "Visitor",
      visitorEntry: "Visitor Entry",
      visitorPass: "Visitor Pass",
      deliveryLogs: "Delivery Logs",
      amenitiesBooking: "Amenities Booking",
      gymBooking: "Gym Booking",
      poolBooking: "Pool Booking",
      meetingRoom: "Meeting Room",
      eventHall: "Event Hall Reservation",
      communication: "Communication",
      announcements: "Announcements",
      notices: "Notices",
      broadcast: "SMS / Email Broadcast",
      feedback: "Complaint Feedback",
      staffManagement: "Employee Management",
      staffList: "Employees",
      securityGuards: "Security Guards",
      cleaningStaff: "Cleaning Staff",
      attendance: "Attendance",
      shiftSchedule: "Shift Schedule",
      documents: "Documents",
      contracts: "Contracts",
      residentForms: "Resident Forms",
      rules: "Rules & Regulations",
      uploadFiles: "Upload Files",
      reports: "Reports",
      paymentReport: "Payment Report",
      occupancyReport: "Occupancy Report",
      maintenanceReport: "Maintenance Report",
      visitorReport: "Visitor Report",
      userManagement: "User Management",
      users: "Users",
      roles: "Roles & Permissions",
      accessLogs: "Access Logs",
      settings: "Settings",
      companyProfile: "Company Profile",
      condoInfo: "Condo Info",
      currencyTax: "Currency / Tax",
      notificationSettings: "Notification Settings",
      backup: "Backup",
      aquara: "Aqara",
      appearance: "Appearance & Colours",
      profile: "Profile",
      signOut: "Sign out",
    },
    mm: {
      home: "ပင်မစာမျက်နှာ",
      dashboard: "ဒက်ရှ်ဘုတ်",
      masterSetting: "အခြေခံဆက်တင်များ",
      propertyManagement: "အိမ်ခြံမြေ",
      buildings: "အဆောက်အဦးများ / မျှော်စင်များ",
      floors: "အလွှာများ",
      units: "ယူနစ်များ / အခန်းများ",
      unitTypes: "ယူနစ်အမျိုးအစားများ",
      facilities: "အသုံးအဆောင်များ / ဘုံနေရာများ",
      residentManagement: "နေထိုင်သူ",
      owners: "အိမ်ပိုင်ရှင်များ",
      tenants: "အငှားနေထိုင်သူများ",
      familyMembers: "မိသားစုဝင်များ",
      moveInOut: "အဝင် / အထွက်",
      residentDirectory: "နေထိုင်သူများစာရင်း",
      utilityBillsType: "ယူတီလီတီဘေလ်အမျိုးအစားများ",
      electricityMeter: "လျှပ်စစ်မီတာ",
      requestType: "တောင်းဆိုမှုအမျိုးအစားများ",
      billingFinance: "ငွေတောင်းခံလွှာနှင့် ဘဏ္ဍာရေး",
      invoiceGeneration: "ငွေတောင်းခံလွှာထုတ်ခြင်း",
      maintenanceFees: "လစဉ်ထိန်းသိမ်းခများ",
      utilityBills: "ယူတီလီတီဘေလ်များ",
      internetBills: "အင်တာနက်ဘေလ်များ",
      entertainmentBills: "ဖျော်ဖြေရေးဘေလ်များ",
      evChargingBills: "EV အားသွင်းဘေလ်များ",
      lateFees: "နောက်ကျကြေးများ",
      paymentRecords: "ငွေပေးချေမှုမှတ်တမ်းများ",
      refunds: "ငွေပြန်အမ်းမှုများ",
      expenseTracking: "အသုံးစရိတ်ခြေရာခံခြင်း",
      maintenance: "ပြုပြင်ထိန်းသိမ်းမှု",
      requests: "တောင်းဆိုမှုများ",
      preventiveSchedule: "ကြိုတင်ထိန်းသိမ်းမှု အချိန်ဇယား",
      createTicket: "တိုင်ကြားချက်အသစ်ဖွင့်ရန်",
      workOrders: "လုပ်ငန်းအမိန့်များ",
      technicianAssignment: "စက်မှုကျွမ်းကျင်သူတာဝန်ပေးခြင်း",
      preventiveMaintenance: "ကြိုတင်ထိန်းသိမ်းမှုအချိန်ဇယား",
      complaintManagement: "တိုင်ကြားချက်",
      parkingManagement: "ကားပါကင်",
      parkingSlots: "ကားပါကင်နေရာများ",
      vehicleRegistration: "ယာဉ်မှတ်ပုံတင်ခြင်း",
      guestParking: "ဧည့်သည်ကားပါကင်",
      parkingFees: "ကားပါကင်ခများ",
      visitorManagement: "ဧည့်သည်",
      visitorEntry: "ဧည့်သည်အဝင်",
      visitorPass: "ဧည့်သည်ဝင်ခွင့်ကတ်",
      deliveryLogs: "ပို့ဆောင်မှုမှတ်တမ်းများ",
      amenitiesBooking: "အသုံးအဆောင်ဘွတ်ကင်လုပ်ခြင်း",
      gymBooking: "ဂျင်မ်ဘွတ်ကင်",
      poolBooking: "ရေကူးကန်ဘွတ်ကင်",
      meetingRoom: "အစည်းအဝေးခန်း",
      eventHall: "ပွဲခန်းမဘွတ်ကင်",
      communication: "ဆက်သွယ်ရေး",
      announcements: "ကြေငြာချက်များ",
      notices: "အသိပေးချက်များ",
      broadcast: "SMS / အီးမေးလ် ပေးပို့ခြင်း",
      feedback: "တိုင်ကြားချက်တုံ့ပြန်မှု",
      staffManagement: "ဝန်ထမ်းစီမံခန့်ခွဲမှု",
      staffPortal: "ဝန်ထမ်း Portal",
      staffList: "ဝန်ထမ်းစာရင်း",
      securityGuards: "လုံခြုံရေးဝန်ထမ်းများ",
      cleaningStaff: "သန့်ရှင်းရေးဝန်ထမ်းများ",
      attendance: "တက်ရောက်မှု",
      shiftSchedule: "အလှည့်ကျတာဝန်အချိန်ဇယား",
      documents: "စာရွက်စာတမ်းများ",
      contracts: "စာချုပ်များ",
      residentForms: "နေထိုင်သူပုံစံများ",
      rules: "စည်းမျဉ်းစည်းကမ်းများ",
      uploadFiles: "ဖိုင်တင်ရန်",
      reports: "အစီရင်ခံစာများ",
      paymentReport: "ငွေပေးချေမှုအစီရင်ခံစာ",
      occupancyReport: "နေထိုင်မှုအစီရင်ခံစာ",
      maintenanceReport: "ပြုပြင်ထိန်းသိမ်းမှုအစီရင်ခံစာ",
      visitorReport: "ဧည့်သည်အစီရင်ခံစာ",
      userManagement: "အသုံးပြုသူစီမံခန့်ခွဲမှု",
      users: "အသုံးပြုသူများ",
      roles: "အခန်းကဏ္ဍနှင့် ခွင့်ပြုချက်များ",
      accessLogs: "ဝင်ရောက်မှုမှတ်တမ်းများ",
      settings: "ဆက်တင်များ",
      companyProfile: "ကုမ္ပဏီအချက်အလက်",
      condoInfo: "ကွန်ဒိုအချက်အလက်",
      currencyTax: "ငွေကြေးနှင့် အခွန်",
      notificationSettings: "အကြောင်းကြားချက်ဆက်တင်များ",
      backup: "ဒေတာသိမ်းဆည်းမှု",
      aquara: "Aqara",
      appearance: "အသွင်အပြင်နှင့် အရောင်",
      profile: "ပရိုဖိုင်",
      signOut: "ထွက်ရန်",
    },
  }[safeLang];

  useEffect(() => {
    if (!pathname) return;
    closeMobile();

    const overview = pathname.startsWith("/dashboard/overview/") ? pathname.split("/")[3] : null;
    const openOverview: Record<string, (value: boolean) => void> = {
      property: setPropertyOpened, residents: setResidentOpened, billing: setFinanceOpened,
      maintenance: setOperationsOpened, visitors: setVisitorOpened, amenities: setAmenitiesOpened,
      communication: setCommunicationOpened, staff: setStaffOpened, documents: setAdminOpened,
      reports: setReportsOpened, "master-setting": setMasterSettingOpened,
      settings: setSettingsOpened, "user-management": setUserManagementOpened,
    };
    if (overview && Object.hasOwn(openOverview, overview)) openOverview[overview](true);

    if (pathname.includes("/dashboard/buildings") || 
        pathname.includes("/dashboard/floors") || 
        pathname.includes("/dashboard/units") || 
        pathname.includes("/dashboard/facilities") ||
        pathname.includes("/dashboard/3d-view")) {
      setPropertyOpened(true);
    }
    if (pathname.includes("/dashboard/residents")) {
      setResidentOpened(true);
    }
    if (pathname.includes("/dashboard/billing") || 
        pathname.includes("/dashboard/payments") || 
        pathname.includes("/dashboard/finance")) {
      setFinanceOpened(true);
    }
    if (pathname.includes("/dashboard/maintenance")) {
      setOperationsOpened(true);
    }
    if (pathname.includes("/dashboard/parking")) {
      setParkingOpened(true);
    }
    if (pathname.includes("/dashboard/visitors")) {
      setVisitorOpened(true);
    }
    if (pathname.includes("/dashboard/amenities")) {
      setAmenitiesOpened(true);
    }
    if (pathname.includes("/dashboard/communication") || 
        pathname.includes("/dashboard/announcements")) {
      setCommunicationOpened(true);
    }
    if (pathname.includes("/dashboard/staff")) {
      setStaffOpened(true);
    }
    if (pathname.includes("/dashboard/documents")) {
      setAdminOpened(true);
    }
    if (pathname.includes("/dashboard/reports")) {
      setReportsOpened(true);
    }
    if (pathname.includes("/dashboard/user-management")) {
      setUserManagementOpened(true);
    }
    if (pathname.includes("/dashboard/master-setting") || pathname.includes("/dashboard/master-setting/unit-types") || pathname.includes("/dashboard/master-setting/document-type") || pathname.includes("/dashboard/master-setting/staff-type") || pathname.includes("/dashboard/master-setting/resident-type") || pathname.includes("/dashboard/master-setting/utility-bills-type")) {
      setMasterSettingOpened(true);
    }
    if (pathname.includes("/dashboard/settings") || pathname.includes("/dashboard/aquara")) {
      setSettingsOpened(true);
    }
  }, [pathname, closeMobile]);

  const overviewLink = (menu: string) => (
    <NavLink component={Link} href={`/dashboard/overview/${menu}`} label={t.dashboard}
      leftSection={<IconChartPie size={18} />} className={classes.navLink}
      active={pathname === `/dashboard/overview/${menu}`} />
  );

  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    return <VisitorAppShell dashboardsEnabled={dashboardsEnabled} session={session} showIntegrations={showIntegrations}>{children}</VisitorAppShell>;
  }

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ 
        width: 250, 
        breakpoint: "sm",
        collapsed: { mobile: !mobileOpened, desktop: !desktopOpened }
      }}
      padding={{ base: "xs", sm: "md" }}
    >
      <AppShell.Header className={classes.header}>
        <Group h="100%" px={{ base: "xs", sm: "md" }} justify="space-between" wrap="nowrap" gap="xs">
          <Group gap="xs" wrap="nowrap">
            <Image src={branding.logoUrl} alt="Company logo" h={52} w={82} fit="contain" />
            <Text fw={700} size="lg" className="ayer-wordmark" visibleFrom="sm">
              Ayer Apex CMS
            </Text>
            <Burger hiddenFrom="sm" opened={mobileOpened} onClick={toggleMobile} size="sm" color="#5d5f5f" ml="xs" aria-label={mobileOpened ? "Close navigation" : "Open navigation"} aria-expanded={mobileOpened} aria-controls="dashboard-navigation" />
            <Burger visibleFrom="sm" opened={!desktopOpened} onClick={toggleDesktop} size="sm" color="#5d5f5f" ml="xs" aria-label={desktopOpened ? "Collapse navigation" : "Expand navigation"} aria-expanded={desktopOpened} aria-controls="dashboard-navigation" />
          </Group>
          <Group gap="xs" wrap="nowrap">
            <NavClock />
            <Menu shadow="md" width={150}>
              <Menu.Target>
                <Button variant="default" color="gray" px={8} radius="xl" aria-label={`Language: ${languages[safeLang].label}`}
                  leftSection={<LanguageFlag language={safeLang} />}>
                  {safeLang === "mm" ? "Myanmar" : "English"}
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item 
                  leftSection={<LanguageFlag language="en" size={20} />}
                  onClick={() => setLang("en")}
                >
                  English
                </Menu.Item>
                <Menu.Item 
                  leftSection={<LanguageFlag language="mm" size={20} />}
                  onClick={() => setLang("mm")}
                >
                  Myanmar
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
            <NotificationBell />
            <Menu shadow="md" width={200}>
              <Menu.Target>
                <Button variant="subtle" color="black" px="xs" radius="md">
                  <Group gap="xs">
                    <IconUserCircle size={24} />
                    <Text size="md" fw={500} visibleFrom="sm" c="black">
                      {session?.user?.name || "Admin"}
                    </Text>
                  </Group>
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{session?.user?.name || "Admin"}</Menu.Label>
                {can("users") && <Menu.Item leftSection={<IconUser size={16} />} component={Link} href="/dashboard/user-management/users">{t.profile}</Menu.Item>}
                <Menu.Item
                  leftSection={<IconLogout size={16} />}
                  onClick={() => signOut({ callbackUrl: "/login?signedOut=1" })}
                >
                  {t.signOut}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      {mobileOpened && <button type="button" className={classes.mobileBackdrop} aria-label="Close navigation" onClick={closeMobile} />}
      <AppShell.Navbar id="dashboard-navigation" className={classes.navbar} data-mobile-open={mobileOpened}>
        <FocusTrap active={Boolean(isMobile && mobileOpened)}>
        <Box className={classes.navbarLinks} onClick={(event) => {
          if (isMobile && event.target instanceof Element && event.target.closest('a[href]')) closeMobile();
        }}>
          <Box className={classes.mobileDrawerHeader}>
            <Image src={branding.logoUrl} alt="Company logo" h={52} w={90} fit="contain" />
            <Button variant="subtle" className={classes.mobileClose} onClick={closeMobile} aria-label="Close navigation"><IconX size={22} /></Button>
          </Box>
          <NavLink
            component={Link}
            href="/dashboard"
            label={t.dashboard}
            leftSection={<IconPalette size={20} />}
            className={classes.navLink}
            active={isSidebarPathActive(pathname, "/dashboard")}
          />

          {can("property") && <NavLink
            label={t.propertyManagement}
            leftSection={<IconBuilding size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={propertyOpened}
            onChange={setPropertyOpened}
          >
            {overviewLink("property")}
            <NavLink
              component={Link}
              href="/dashboard/buildings"
              label={t.buildings}
              leftSection={<IconBuilding size={18} />}
              className={classes.navLink}
              active={isSidebarPathActive(pathname, "/dashboard/buildings")}
            />
            <NavLink
              component={Link}
              href="/dashboard/floors"
              label={t.floors}
              leftSection={<IconDatabase size={18} />}
              className={classes.navLink}
              active={isSidebarPathActive(pathname, "/dashboard/floors")}
            />
            <NavLink
              component={Link}
              href="/dashboard/units"
              label={t.units}
              leftSection={<IconHome size={18} />}
              className={classes.navLink}
              active={isSidebarPathActive(pathname, "/dashboard/units")}
            />
            <NavLink
              component={Link}
              href="/dashboard/facilities"
              label={t.facilities}
              leftSection={<IconBuilding size={18} />}
              className={classes.navLink}
              active={isSidebarPathActive(pathname, "/dashboard/facilities")}
            />
            <NavLink
              component={Link}
              href="/dashboard/3d-view"
              label={lang === "mm" ? "3D မြင်ကွင်း" : "3D View"}
              leftSection={<IconCube size={18} />}
              className={classes.navLink}
              active={isSidebarPathActive(pathname, "/dashboard/3d-view")}
            />
            <NavLink
              component={Link}
              href="/dashboard/3d-view/editor"
              label={lang === "mm" ? "3D Layout ပြင်ရန်" : "3D Layout Editor"}
              leftSection={<IconLayoutGrid size={18} />}
              className={classes.navLink}
              active={isSidebarPathActive(pathname, "/dashboard/3d-view/editor")}
            />
            <NavLink
              component={Link}
              href="/dashboard/3d-view/tours"
              label={lang === "mm" ? "360° ဓာတ်ပုံများ" : "360° Tours"}
              leftSection={<IconView360 size={18} />}
              className={classes.navLink}
              active={isSidebarPathActive(pathname, "/dashboard/3d-view/tours")}
            />
          </NavLink>}


          {can("residents") && <NavLink
            label={t.residentManagement}
            leftSection={<IconUsers size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={residentOpened}
            onChange={setResidentOpened}
          >
            {overviewLink("residents")}
            <NavLink component={Link} href="/dashboard/residents/directory" label="Resident List" leftSection={<IconAddressBook size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/residents/directory")} />
            <NavLink component={Link} href="/dashboard/residents/family" label={t.familyMembers} leftSection={<IconUsers size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/residents/family")} />
            <NavLink component={Link} href="/dashboard/residents/move-in-out" label={t.moveInOut} leftSection={<IconUserPlus size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/residents/move-in-out")} />
          </NavLink>}


          {can("billing") && <NavLink
            label={t.billingFinance}
            leftSection={<IconReceipt size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={financeOpened}
            onChange={setFinanceOpened}
          >
            {overviewLink("billing")}
            <NavLink component={Link} href="/dashboard/billing/invoice" label={t.invoiceGeneration} leftSection={<IconFileInvoice size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/invoice")} />
            <NavLink component={Link} href="/dashboard/billing/maintenance" label={t.maintenanceFees} leftSection={<IconTools size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/maintenance")} />
            <NavLink component={Link} href="/dashboard/billing/utilities" label={t.utilityBills} leftSection={<IconDroplet size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/utilities")} />
            <NavLink component={Link} href="/dashboard/billing/internet" label={t.internetBills} leftSection={<IconWifi size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/internet")} />
            <NavLink component={Link} href="/dashboard/billing/entertainment" label={t.entertainmentBills} leftSection={<IconDeviceTv size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/entertainment")} />
            <NavLink component={Link} href="/dashboard/billing/ev-charging" label={t.evChargingBills} leftSection={<IconChargingPile size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/ev-charging")} />
            <NavLink component={Link} href="/dashboard/billing/parking-bills" label={safeLang === "mm" ? "ကားပါကင်ဘေလ်များ" : "Parking Bills"} leftSection={<IconCar size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/parking-bills")} />
            <NavLink component={Link} href="/dashboard/billing/booking-bills" label={safeLang === "mm" ? "ဘွတ်ကင်ဘေလ်များ" : "Booking Bills"} leftSection={<IconCalendarTime size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/booking-bills")} />
            <NavLink component={Link} href="/dashboard/billing/late-fees" label={t.lateFees} leftSection={<IconAlertTriangle size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/late-fees")} />
            <NavLink component={Link} href="/dashboard/billing/payments" label={t.paymentRecords} leftSection={<IconHistory size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/payments")} />
            <NavLink component={Link} href="/dashboard/billing/refunds" label={t.refunds} leftSection={<IconRotate2 size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/refunds")} />
            <NavLink component={Link} href="/dashboard/billing/expenses" label={t.expenseTracking} leftSection={<IconReportMoney size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/billing/expenses")} />
          </NavLink>}


          {canReadServices(session) && <NavLink
            label={t.maintenance}
            leftSection={<IconTools size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={operationsOpened}
            onChange={setOperationsOpened}
          >
            {overviewLink("maintenance")}
            <NavLink component={Link} href="/dashboard/maintenance" label={t.requests} leftSection={<IconClipboardList size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/maintenance")} />
            <NavLink component={Link} href="/dashboard/maintenance/orders" label={t.workOrders} leftSection={<IconClipboardList size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/maintenance/orders")} />
            {canManageServices(session) && <NavLink component={Link} href="/dashboard/maintenance/preventive" label={t.preventiveSchedule} leftSection={<IconCalendarStats size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/maintenance/preventive")} />}
          </NavLink>}

          {/* Parking Menu Hidden
          <NavLink
            label={t.parkingManagement}
            leftSection={<IconCar size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={parkingOpened}
            onChange={setParkingOpened}
          >
            <NavLink component={Link} href="/dashboard/parking/slots" label={t.parkingSlots} leftSection={<IconParkingCircle size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/parking/slots")} />
            <NavLink component={Link} href="/dashboard/parking/registration" label={t.vehicleRegistration} leftSection={<IconId size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/parking/registration")} />
            <NavLink component={Link} href="/dashboard/parking/guest" label={t.guestParking} leftSection={<IconUserCheck size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/parking/guest")} />
          </NavLink>
          */}

          {can("visitors") && <NavLink
            label={t.visitorManagement}
            leftSection={<IconDoorEnter size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={visitorOpened}
            onChange={setVisitorOpened}
          >
            {overviewLink("visitors")}
            <NavLink component={Link} href="/dashboard/visitors/registration" label={safeLang === "mm" ? "ဧည့်သည်များ" : "Visitors"} leftSection={<IconIdBadge size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/visitors/registration")} />
            {canReadServices(session) && <NavLink component={Link} href={vipVisitor.href} label={vipVisitor[safeLang]} leftSection={<IconClipboardList size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, vipVisitor.href)} />}
            <NavLink component={Link} href="/dashboard/visitors/delivery" label={t.deliveryLogs} leftSection={<IconTruck size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/visitors/delivery")} />
          </NavLink>}


          {can("amenities") && <NavLink
            label={t.amenitiesBooking}
            leftSection={<IconPool size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={amenitiesOpened}
            onChange={setAmenitiesOpened}
          >
            {overviewLink("amenities")}
            <NavLink component={Link} href="/dashboard/amenities/gym" label={t.gymBooking} leftSection={<IconBarbell size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/amenities/gym")} />
            <NavLink component={Link} href="/dashboard/amenities/pool" label={t.poolBooking} leftSection={<IconPool size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/amenities/pool")} />
            <NavLink component={Link} href="/dashboard/amenities/meeting" label={t.meetingRoom} leftSection={<IconArmchair size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/amenities/meeting")} />
            <NavLink component={Link} href="/dashboard/amenities/bbq" label="BBQ" leftSection={<IconMeat size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/amenities/bbq")} />
            <NavLink component={Link} href="/dashboard/amenities/event" label={t.eventHall} leftSection={<IconGlassFull size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/amenities/event")} />
          </NavLink>}


          {can("communication") && <NavLink
            label={t.communication}
            leftSection={<IconSpeakerphone size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={communicationOpened}
            onChange={setCommunicationOpened}
          >
            {overviewLink("communication")}
            <NavLink component={Link} href="/dashboard/announcements" label={t.announcements} leftSection={<IconSpeakerphone size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/announcements")} />
            <NavLink component={Link} href="/dashboard/communication/notices" label={t.notices} leftSection={<IconFileText size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/communication/notices")} />
            <NavLink component={Link} href="/dashboard/communication/broadcast" label={t.broadcast} leftSection={<IconMail size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/communication/broadcast")} />
            <NavLink component={Link} href="/dashboard/communication/feedback" label={t.feedback} leftSection={<IconMessageReport size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/communication/feedback")} />
          </NavLink>}


          {can("staff") && <NavLink
            label={t.staffManagement}
            leftSection={<IconUsersGroup size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={staffOpened}
            onChange={setStaffOpened}
          >
            {overviewLink("staff")}
            <NavLink component={Link} href="/dashboard/staff/list" label={t.staffList} leftSection={<IconUsers size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/staff/list")} />
            <NavLink component={Link} href="/dashboard/staff/attendance" label={t.attendance} leftSection={<IconClock size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/staff/attendance")} />
            <NavLink component={Link} href="/dashboard/staff/shift" label={t.shiftSchedule} leftSection={<IconCalendarTime size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/staff/shift")} />
          </NavLink>}


          {can("documents") && <NavLink
            label={t.documents}
            leftSection={<IconFileText size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={adminOpened}
            onChange={setAdminOpened}
          >
            {overviewLink("documents")}
            <NavLink component={Link} href="/dashboard/documents/list" label="Document List" leftSection={<IconClipboardList size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/documents/list")} />
          </NavLink>}


          {can("reports") && <NavLink
            label={t.reports}
            leftSection={<IconChartBar size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={reportsOpened}
            onChange={setReportsOpened}
          >
            {overviewLink("reports")}
            <NavLink component={Link} href="/dashboard/reports/payment" label={t.paymentReport} leftSection={<IconCash size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/reports/payment")} />
            <NavLink component={Link} href="/dashboard/reports/occupancy" label={t.occupancyReport} leftSection={<IconHome size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/reports/occupancy")} />
            <NavLink component={Link} href="/dashboard/reports/maintenance" label={t.maintenanceReport} leftSection={<IconTools size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/reports/maintenance")} />
            <NavLink component={Link} href="/dashboard/reports/visitor" label={t.visitorReport} leftSection={<IconDoorEnter size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/reports/visitor")} />
          </NavLink>}


          {can("settings") && <NavLink
            label={t.masterSetting}
            leftSection={<IconSettings size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={masterSettingOpened}
            onChange={setMasterSettingOpened}
          >
            {overviewLink("master-setting")}
            <NavLink
              component={Link}
              href="/dashboard/master-setting/unit-types"
              label={t.unitTypes}
              leftSection={<IconPalette size={18} />}
              className={classes.navLink}
              active={isSidebarPathActive(pathname, "/dashboard/master-setting/unit-types")}
            />
            <NavLink component={Link} href="/dashboard/master-setting/payment-method" label="Payment Methods" leftSection={<IconCreditCard size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/payment-method")} />
            <NavLink component={Link} href="/dashboard/master-setting/payment-type" label="Payment Types" leftSection={<IconCoin size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/payment-type")} />
            <NavLink component={Link} href="/dashboard/master-setting/document-type" label="Document Types" leftSection={<IconFileText size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/document-type")} />
            <NavLink component={Link} href="/dashboard/master-setting/resident-type" label="Resident Types" leftSection={<IconUser size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/resident-type")} />
            <NavLink component={Link} href="/dashboard/master-setting/utility-bills-type" label={t.utilityBillsType} leftSection={<IconDroplet size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/utility-bills-type")} />
            <NavLink component={Link} href="/dashboard/master-setting/request-type" label={t.requestType} leftSection={<IconMessageReport size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/request-type")} />
            <NavLink component={Link} href="/dashboard/master-setting/electricity-meter" label={t.electricityMeter} leftSection={<IconSettings size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/electricity-meter")} />
            <NavLink component={Link} href="/dashboard/master-setting/booking-prices" label={safeLang === "mm" ? "ဘွတ်ကင်ဈေးနှုန်းများ" : "Booking Prices"} leftSection={<IconCalendarTime size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/booking-prices")} />
            <NavLink component={Link} href="/dashboard/master-setting/custom-columns" label={safeLang === "mm" ? "စိတ်ကြိုက်ကော်လံများ" : "Custom Columns"} leftSection={<IconSettings size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/master-setting/custom-columns")} />
          </NavLink>}


          {can("settings") && <NavLink
            label={t.settings}
            leftSection={<IconSettings size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={settingsOpened}
            onChange={setSettingsOpened}
          >
            {overviewLink("settings")}
            <NavLink component={Link} href="/dashboard/settings" label={t.appearance} leftSection={<IconPalette size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/settings")} />
            <NavLink component={Link} href="/dashboard/settings/company-profile" label={t.companyProfile} leftSection={<IconBuilding size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/settings/company-profile")} />
            <NavLink component={Link} href="/dashboard/settings/condo-info" label={t.condoInfo} leftSection={<IconBuildingSkyscraper size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/settings/condo-info")} />
            <NavLink component={Link} href="/dashboard/settings/currency-tax" label={t.currencyTax} leftSection={<IconCoin size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/settings/currency-tax")} />
            <NavLink component={Link} href="/dashboard/settings/notification-settings" label={t.notificationSettings} leftSection={<IconBell size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/settings/notification-settings")} />
            <NavLink component={Link} href="/dashboard/settings/backup" label={t.backup} leftSection={<IconDeviceFloppy size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/settings/backup")} />
            {showIntegrations && <NavLink component={Link} href={integrationsLink.href} label={integrationsLink.label[safeLang === "mm" ? 1 : 0]} leftSection={<IconSettings size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, integrationsLink.href)} />}
            {canManageAquara(session?.user) && <NavLink component={Link} href="/dashboard/aquara" label={t.aquara} leftSection={<IconCpu size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/aquara")} />}
          </NavLink>}


          {can("users") && <NavLink
            label={t.userManagement}
            leftSection={<IconKey size={20} />}
            childrenOffset={28}
            className={classes.navLink}
            opened={userManagementOpened}
            onChange={setUserManagementOpened}
          >
            {overviewLink("user-management")}
            <NavLink component={Link} href="/dashboard/user-management/users" label={t.users} leftSection={<IconUsers size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/user-management/users")} />
            <NavLink component={Link} href="/dashboard/user-management/roles" label={t.roles} leftSection={<IconLock size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/user-management/roles")} />
            <NavLink component={Link} href="/dashboard/user-management/access-logs" label={t.accessLogs} leftSection={<IconEye size={18} />} className={classes.navLink} active={isSidebarPathActive(pathname, "/dashboard/user-management/access-logs")} />
          </NavLink>}

        </Box>
        </FocusTrap>
      </AppShell.Navbar>

      <AppShell.Main data-dashboard-main="" className={classes.main}><ModuleNavigation session={session} />{children}</AppShell.Main>
    </AppShell>
  );
}
