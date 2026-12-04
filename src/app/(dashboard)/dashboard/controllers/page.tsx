"use client";

import { useState, useEffect, useMemo } from "react";
import { appDayjs } from "@/lib/date-time";
import {
  Title,
  Text,
  Paper,
  Stack,
  Group,
  Button,
  TextInput,
  NumberInput,
  Select,
  Table,
  Badge,
  ActionIcon,
  Modal,
  Card,
  SimpleGrid,
  ThemeIcon,
  Loader,
  Center,
  Switch,
  Tooltip,
  Divider,
  Box,
  Alert,
} from "@mantine/core";
import {
  IconCpu,
  IconPlus,
  IconRefresh,
  IconEdit,
  IconTrash,
  IconHistory,
  IconAdjustments,
  IconSearch,
  IconBulb,
  IconWind,
  IconSnowflake,
  IconLock,
  IconWindow,
  IconDroplet,
  IconPlug,
  IconDeviceTv,
  IconCheck,
  IconAlertCircle,
  IconClock,
  IconHome,
  IconLayersLinked,
  IconServer,
  IconHash,
  IconId,
  IconActivity,
  IconSparkles,
} from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";

// ── Types ────────────────────────────────────────────────────────────────────

interface Device {
  id: string;
  code: string;
  controllerId: string;
  name: string;
  icon: string;
  coilAddress: number;
  state: boolean;
  desiredState: boolean;
  reportedState: boolean;
  status: string;
}

interface CondoUnit {
  id: string;
  unitNumber: string;
  building?: { name: string };
  floor?: { name: string };
}

interface Controller {
  id: string;
  code: string;
  name: string;
  ip: string;
  port: number;
  unitId: number;
  condoUnitId: string | null;
  condoUnit?: { id: string; unitNumber: string } | null;
  status: string;
  lastSeenAt: string | null;
  createdAt: string;
  devices: Device[];
}

interface CommandLog {
  id: string;
  controllerId: string;
  deviceId: string;
  device?: { name: string };
  residentId: string | null;
  requestId: string | null;
  command: boolean;
  result: string;
  errorMessage: string | null;
  executedAt: string;
}

// ── Icon & Color Helpers ─────────────────────────────────────────────────────

const ICON_OPTIONS = [
  { value: "lightbulb", label: "Lightbulb / မီး", color: "amber" },
  { value: "fan", label: "Fan / ပန်ကာ", color: "teal" },
  { value: "ac", label: "Air Conditioner / အဲကွန်း", color: "cyan" },
  { value: "curtain", label: "Curtain / ကုလားကာ", color: "grape" },
  { value: "pump", label: "Water Pump / ရေစုပ်စက်", color: "blue" },
  { value: "lock", label: "Door Lock / တံခါးလော့ခ်", color: "orange" },
  { value: "power", label: "Power Socket / ပလပ်ပေါက်", color: "green" },
  { value: "tv", label: "TV / တီဗွီ", color: "red" },
];

function getDeviceIcon(iconName: string, size = 18) {
  switch (iconName.toLowerCase()) {
    case "wind":
    case "fan":
      return <IconWind size={size} />;
    case "ac":
    case "air_conditioner":
      return <IconSnowflake size={size} />;
    case "lock":
    case "door":
      return <IconLock size={size} />;
    case "curtain":
      return <IconWindow size={size} />;
    case "pump":
    case "water":
      return <IconDroplet size={size} />;
    case "socket":
    case "power":
      return <IconPlug size={size} />;
    case "tv":
      return <IconDeviceTv size={size} />;
    default:
      return <IconBulb size={size} />;
  }
}

function getDeviceColor(iconName: string): string {
  switch (iconName.toLowerCase()) {
    case "wind":
    case "fan":
      return "teal";
    case "ac":
    case "air_conditioner":
      return "cyan";
    case "lock":
    case "door":
      return "orange";
    case "curtain":
      return "grape";
    case "pump":
    case "water":
      return "blue";
    case "socket":
    case "power":
      return "green";
    case "tv":
      return "red";
    default:
      return "amber";
  }
}

// ── Main Page Component ──────────────────────────────────────────────────────

export default function ControllersPage() {
  const [loading, setLoading] = useState(true);
  const [controllers, setControllers] = useState<Controller[]>([]);
  const [units, setUnits] = useState<CondoUnit[]>([]);
  const [search, setSearch] = useState("");

  // Controller Add/Edit Modal
  const [controllerModalOpen, setControllerModalOpen] = useState(false);
  const [editingController, setEditingController] = useState<Controller | null>(null);
  const [formName, setFormName] = useState("");
  const [formIp, setFormIp] = useState("192.168.1.101");
  const [formPort, setFormPort] = useState<number | string>(502);
  const [formUnitId, setFormUnitId] = useState<number | string>(1);
  const [formCondoUnitId, setFormCondoUnitId] = useState<string | null>(null);
  const [formStatus, setFormStatus] = useState("Active");
  const [savingController, setSavingController] = useState(false);

  // Manage Coils Modal
  const [activeController, setActiveController] = useState<Controller | null>(null);
  const [coilsModalOpen, setCoilsModalOpen] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);

  // Add/Edit Coil Modal
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [deviceName, setDeviceName] = useState("");
  const [deviceCoilAddr, setDeviceCoilAddr] = useState<number | string>(0);
  const [deviceIcon, setDeviceIcon] = useState("lightbulb");
  const [deviceStatus, setDeviceStatus] = useState("Active");
  const [savingDevice, setSavingDevice] = useState(false);

  // Live Test Tracking
  const [testingDeviceId, setTestingDeviceId] = useState<string | null>(null);

  // Logs Modal
  const [logsModalOpen, setLogsModalOpen] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logs, setLogs] = useState<CommandLog[]>([]);

  // ── Data Loader ────────────────────────────────────────────────────────────

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/controllers");
      if (!res.ok) throw new Error("Failed to load controllers");
      const data = await res.json();
      setControllers(data.controllers || []);
      setUnits(data.units || []);

      if (activeController) {
        const refreshed = (data.controllers || []).find((c: Controller) => c.id === activeController.id);
        if (refreshed) setActiveController(refreshed);
      }
    } catch (err: any) {
      notifications.show({
        color: "red",
        title: "Error loading controllers",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ── Controller Handlers ────────────────────────────────────────────────────

  const openAddController = () => {
    setEditingController(null);
    setFormName(`Controller ${controllers.length + 1}`);
    setFormIp("192.168.1.101");
    setFormPort(502);
    setFormUnitId(1);
    setFormCondoUnitId(null);
    setFormStatus("Active");
    setControllerModalOpen(true);
  };

  const openEditController = (c: Controller) => {
    setEditingController(c);
    setFormName(c.name);
    setFormIp(c.ip);
    setFormPort(c.port);
    setFormUnitId(c.unitId);
    setFormCondoUnitId(c.condoUnitId || null);
    setFormStatus(c.status);
    setControllerModalOpen(true);
  };

  const handleSaveController = async () => {
    if (!formName.trim() || !formIp.trim()) {
      notifications.show({ color: "red", title: "Validation Error", message: "Name and IP address are required." });
      return;
    }

    try {
      setSavingController(true);
      const payload = {
        name: formName.trim(),
        ip: formIp.trim(),
        port: Number(formPort) || 502,
        unitId: Number(formUnitId) || 1,
        condoUnitId: formCondoUnitId || null,
        status: formStatus,
      };

      let res: Response;
      if (editingController) {
        res = await fetch(`/api/controllers/${editingController.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch("/api/controllers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Save failed");
      }

      notifications.show({
        color: "green",
        title: "Saved Successfully",
        message: `Controller "${formName}" has been ${editingController ? "updated" : "created"}.`,
      });

      setControllerModalOpen(false);
      await loadData();
    } catch (err: any) {
      notifications.show({ color: "red", title: "Save Error", message: err.message });
    } finally {
      setSavingController(false);
    }
  };

  const handleDeleteController = async (c: Controller) => {
    if (!confirm(`Are you sure you want to delete controller "${c.name}"? This will delete all its configured coils.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/controllers/${c.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      notifications.show({ color: "green", title: "Deleted", message: `Controller "${c.name}" removed.` });
      await loadData();
    } catch (err: any) {
      notifications.show({ color: "red", title: "Delete Error", message: err.message });
    }
  };

  // ── Coil / Device Handlers ─────────────────────────────────────────────────

  const openManageCoils = (c: Controller) => {
    setActiveController(c);
    setCoilsModalOpen(true);
  };

  const openAddDevice = () => {
    if (!activeController) return;
    setEditingDevice(null);
    const usedAddrs = new Set(activeController.devices.map((d) => d.coilAddress));
    let nextAddr = 0;
    while (usedAddrs.has(nextAddr) && nextAddr < 8) nextAddr++;

    setDeviceName(`Channel ${nextAddr + 1} Device`);
    setDeviceCoilAddr(nextAddr);
    setDeviceIcon("lightbulb");
    setDeviceStatus("Active");
    setDeviceModalOpen(true);
  };

  const openEditDevice = (d: Device) => {
    setEditingDevice(d);
    setDeviceName(d.name);
    setDeviceCoilAddr(d.coilAddress);
    setDeviceIcon(d.icon);
    setDeviceStatus(d.status);
    setDeviceModalOpen(true);
  };

  const handleSaveDevice = async () => {
    if (!activeController) return;
    if (!deviceName.trim()) {
      notifications.show({ color: "red", title: "Validation Error", message: "Device name is required." });
      return;
    }

    try {
      setSavingDevice(true);
      const payload = {
        name: deviceName.trim(),
        coilAddress: Number(deviceCoilAddr),
        icon: deviceIcon,
        status: deviceStatus,
      };

      let res: Response;
      if (editingDevice) {
        res = await fetch(`/api/controllers/${activeController.id}/devices/${editingDevice.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch(`/api/controllers/${activeController.id}/devices`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Save failed");
      }

      notifications.show({
        color: "green",
        title: "Saved",
        message: `Device coil ${editingDevice ? "updated" : "added"} successfully.`,
      });

      setDeviceModalOpen(false);
      await loadData();
    } catch (err: any) {
      notifications.show({ color: "red", title: "Error", message: err.message });
    } finally {
      setSavingDevice(false);
    }
  };

  const handleBatchGenerate = async () => {
    if (!activeController) return;
    try {
      setBatchLoading(true);
      const res = await fetch(`/api/controllers/${activeController.id}/devices/batch`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Batch generation failed");

      notifications.show({
        color: "green",
        title: "Default Coils Generated",
        message: data.message || "8 standard coils generated.",
      });
      await loadData();
    } catch (err: any) {
      notifications.show({ color: "red", title: "Error", message: err.message });
    } finally {
      setBatchLoading(false);
    }
  };

  const handleDeleteDevice = async (d: Device) => {
    if (!activeController) return;
    if (!confirm(`Delete coil device "${d.name}" (Coil ${d.coilAddress})?`)) return;

    try {
      const res = await fetch(`/api/controllers/${activeController.id}/devices/${d.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      notifications.show({ color: "green", title: "Deleted", message: `Device "${d.name}" removed.` });
      await loadData();
    } catch (err: any) {
      notifications.show({ color: "red", title: "Error", message: err.message });
    }
  };

  // ── Live Modbus Test ───────────────────────────────────────────────────────

  const handleTestCoil = async (d: Device) => {
    if (!activeController) return;
    const newState = !d.reportedState;
    setTestingDeviceId(d.id);

    try {
      const res = await fetch(`/api/controllers/${activeController.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: d.id, on: newState }),
      });

      const data = await res.json();

      if (data.status === "succeeded") {
        notifications.show({
          color: "green",
          icon: <IconCheck size={18} />,
          title: "Modbus Test Succeeded! ✅",
          message: `${d.name} (Coil ${d.coilAddress}) is now ${newState ? "ON" : "OFF"}. Verified via FC01 Read Back.`,
        });
      } else if (data.status === "verification_failed") {
        notifications.show({
          color: "orange",
          icon: <IconAlertCircle size={18} />,
          title: "Verification Failed ⚠️",
          message: `Coil command was sent, but Read Back reported state did not match.`,
        });
      } else {
        notifications.show({
          color: "red",
          icon: <IconAlertCircle size={18} />,
          title: `Command Failed (${data.status}) ❌`,
          message: data.error || "Controller did not respond.",
        });
      }

      await loadData();
    } catch (err: any) {
      notifications.show({ color: "red", title: "Test Error", message: err.message });
    } finally {
      setTestingDeviceId(null);
    }
  };

  // ── Command Audit Logs ─────────────────────────────────────────────────────

  const openLogs = async (c: Controller) => {
    setActiveController(c);
    setLogsModalOpen(true);
    setLogsLoading(true);
    try {
      const res = await fetch(`/api/controllers/${c.id}/logs`);
      const data = await res.json();
      setLogs(data.logs || []);
    } catch (err: any) {
      notifications.show({ color: "red", title: "Error", message: "Failed to load command logs" });
    } finally {
      setLogsLoading(false);
    }
  };

  // ── Filtered Data ──────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    if (!search.trim()) return controllers;
    const q = search.toLowerCase();
    return controllers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.ip.toLowerCase().includes(q) ||
        (c.condoUnit?.unitNumber && c.condoUnit.unitNumber.toLowerCase().includes(q))
    );
  }, [controllers, search]);

  const unitSelectOptions = useMemo(() => {
    return [
      { value: "", label: "Unassigned / Common Area (ဘုံနေရာ)" },
      ...units.map((u) => ({
        value: u.id,
        label: `Room ${u.unitNumber}${u.floor?.name ? ` · ${u.floor.name}` : ""}${u.building?.name ? ` (${u.building.name})` : ""}`,
      })),
    ];
  }, [units]);

  return (
    <Stack gap="xl">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <Paper p="lg" radius="md" withBorder shadow="xs" bg="white">
        <Group justify="space-between" align="center" wrap="wrap">
          <Group gap="md">
            <ThemeIcon color="blue" size={48} radius="md" variant="light">
              <IconCpu size={28} />
            </ThemeIcon>
            <div>
              <Title order={2} c="#014F86">
                Smart Home Controllers (Modbus TCP)
              </Title>
              <Text c="dimmed" size="sm">
                Manage physical PLC controllers, IP mappings, and 8-channel coils (Lights, AC, Fan, Curtains)
              </Text>
            </div>
          </Group>
          <Group>
            <Button
              variant="default"
              leftSection={<IconRefresh size={16} />}
              onClick={loadData}
              loading={loading}
              radius="md"
            >
              Refresh
            </Button>
            <Button
              color="blue"
              leftSection={<IconPlus size={16} />}
              onClick={openAddController}
              radius="md"
            >
              Add Controller
            </Button>
          </Group>
        </Group>
      </Paper>

      {/* ── Overview Stats ───────────────────────────────────────────────────── */}
      <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
        <Paper p="md" radius="md" withBorder shadow="xs" bg="white">
          <Group justify="space-between">
            <div>
              <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                Total Controllers
              </Text>
              <Text fw={700} size="xl" mt={4}>
                {controllers.length}
              </Text>
            </div>
            <ThemeIcon color="blue" variant="light" size={44} radius="md">
              <IconCpu size={24} />
            </ThemeIcon>
          </Group>
        </Paper>

        <Paper p="md" radius="md" withBorder shadow="xs" bg="white">
          <Group justify="space-between">
            <div>
              <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                Active Controllers
              </Text>
              <Text fw={700} size="xl" c="green" mt={4}>
                {controllers.filter((c) => c.status === "Active").length}
              </Text>
            </div>
            <ThemeIcon color="green" variant="light" size={44} radius="md">
              <IconCheck size={24} />
            </ThemeIcon>
          </Group>
        </Paper>

        <Paper p="md" radius="md" withBorder shadow="xs" bg="white">
          <Group justify="space-between">
            <div>
              <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                Configured Coils / Outputs
              </Text>
              <Text fw={700} size="xl" c="indigo" mt={4}>
                {controllers.reduce((acc, c) => acc + (c.devices?.length || 0), 0)} Coils
              </Text>
            </div>
            <ThemeIcon color="indigo" variant="light" size={44} radius="md">
              <IconLayersLinked size={24} />
            </ThemeIcon>
          </Group>
        </Paper>

        <Paper p="md" radius="md" withBorder shadow="xs" bg="white">
          <Group justify="space-between">
            <div>
              <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                Standard Protocol
              </Text>
              <Text fw={700} size="md" c="#014F86" mt={4}>
                Modbus TCP / Port 502
              </Text>
            </div>
            <ThemeIcon color="orange" variant="light" size={44} radius="md">
              <IconClock size={24} />
            </ThemeIcon>
          </Group>
        </Paper>
      </SimpleGrid>

      {/* ── Search Bar ───────────────────────────────────────────────────────── */}
      <Paper p="sm" radius="md" withBorder shadow="xs" bg="white">
        <TextInput
          placeholder="Search by controller name, IP address, or condo room number..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          radius="md"
        />
      </Paper>

      {/* ── Controllers Table ────────────────────────────────────────────────── */}
      <Paper radius="md" withBorder shadow="xs" bg="white" style={{ overflow: "hidden" }}>
        {loading ? (
          <Center p={50}>
            <Loader size="lg" color="blue" />
          </Center>
        ) : filtered.length === 0 ? (
          <Center p={50}>
            <Stack align="center" gap="xs">
              <ThemeIcon size={64} radius="xl" color="gray" variant="light">
                <IconCpu size={36} />
              </ThemeIcon>
              <Text fw={600} size="lg">
                No controllers found
              </Text>
              <Text c="dimmed" size="sm">
                Add a new Modbus TCP controller to start mapping coil outputs.
              </Text>
              <Button color="blue" leftSection={<IconPlus size={16} />} onClick={openAddController} mt="sm" radius="md">
                Add Controller
              </Button>
            </Stack>
          </Center>
        ) : (
          <Table.ScrollContainer minWidth={850}>
            <Table verticalSpacing="md" highlightOnHover>
              <Table.Thead bg="#F1F5F9">
                <Table.Tr>
                  <Table.Th style={{ color: "#014F86" }}>Controller Name</Table.Th>
                  <Table.Th style={{ color: "#014F86" }}>Assigned Condo Unit</Table.Th>
                  <Table.Th style={{ color: "#014F86" }}>TCP Endpoint</Table.Th>
                  <Table.Th style={{ color: "#014F86" }}>Slave Unit ID</Table.Th>
                  <Table.Th style={{ color: "#014F86" }}>Coils (Channels 1–8)</Table.Th>
                  <Table.Th style={{ color: "#014F86" }}>Status</Table.Th>
                  <Table.Th style={{ color: "#014F86" }}>Last Seen</Table.Th>
                  <Table.Th style={{ textAlign: "right", color: "#014F86" }}>Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {filtered.map((c) => (
                  <Table.Tr key={c.id}>
                    <Table.Td>
                      <Group gap="sm">
                        <ThemeIcon color="blue" variant="light" radius="md" size={36}>
                          <IconCpu size={20} />
                        </ThemeIcon>
                        <div>
                          <Text fw={600} size="sm" c="#1E293B">
                            {c.name}
                          </Text>
                          <Text c="dimmed" size="xs">
                            {c.code}
                          </Text>
                        </div>
                      </Group>
                    </Table.Td>

                    <Table.Td>
                      {c.condoUnit ? (
                        <Badge color="cyan" variant="light" size="md" leftSection={<IconHome size={12} />}>
                          Room {c.condoUnit.unitNumber}
                        </Badge>
                      ) : (
                        <Badge color="gray" variant="outline" size="sm">
                          Common Area (ဘုံနေရာ)
                        </Badge>
                      )}
                    </Table.Td>

                    <Table.Td>
                      <Group gap={6}>
                        <IconServer size={14} color="#64748B" />
                        <Text ff="monospace" fw={600} size="sm" c="#0F172A">
                          {c.ip}:{c.port}
                        </Text>
                      </Group>
                    </Table.Td>

                    <Table.Td>
                      <Badge variant="dot" color="blue" size="sm">
                        Unit ID {c.unitId}
                      </Badge>
                    </Table.Td>

                    <Table.Td>
                      <Badge color="indigo" size="md" variant="filled">
                        {c.devices?.length || 0} Coils Active
                      </Badge>
                    </Table.Td>

                    <Table.Td>
                      <Badge
                        color={c.status === "Active" ? "green" : "red"}
                        variant="light"
                        leftSection={
                          <Box
                            w={6}
                            h={6}
                            style={{
                              borderRadius: "50%",
                              backgroundColor: c.status === "Active" ? "#16A34A" : "#DC2626",
                            }}
                          />
                        }
                      >
                        {c.status}
                      </Badge>
                    </Table.Td>

                    <Table.Td>
                      <Text size="xs" c="dimmed">
                        {c.lastSeenAt ? appDayjs(c.lastSeenAt).format("YYYY-MM-DD hh:mm A") : "Never"}
                      </Text>
                    </Table.Td>

                    <Table.Td style={{ textAlign: "right" }}>
                      <Group gap={6} justify="flex-end">
                        <Tooltip label="Configure 8 Output Channels">
                          <Button
                            size="xs"
                            variant="filled"
                            color="blue"
                            leftSection={<IconAdjustments size={14} />}
                            onClick={() => openManageCoils(c)}
                            radius="md"
                          >
                            Manage Coils ({c.devices?.length || 0})
                          </Button>
                        </Tooltip>

                        <Tooltip label="Command Audit Logs">
                          <ActionIcon variant="light" color="gray" size="md" radius="md" onClick={() => openLogs(c)}>
                            <IconHistory size={16} />
                          </ActionIcon>
                        </Tooltip>

                        <Tooltip label="Edit Controller">
                          <ActionIcon variant="light" color="blue" size="md" radius="md" onClick={() => openEditController(c)}>
                            <IconEdit size={16} />
                          </ActionIcon>
                        </Tooltip>

                        <Tooltip label="Delete Controller">
                          <ActionIcon variant="light" color="red" size="md" radius="md" onClick={() => handleDeleteController(c)}>
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Paper>

      {/* ── Controller Add / Edit Modal ──────────────────────────────────────── */}
      <Modal
        opened={controllerModalOpen}
        onClose={() => setControllerModalOpen(false)}
        title={
          <Group gap="sm">
            <ThemeIcon color="blue" variant="light" size={32} radius="md">
              <IconCpu size={18} />
            </ThemeIcon>
            <Text fw={700} size="md" c="#014F86">
              {editingController ? "Edit Modbus Controller" : "Add Modbus Controller"}
            </Text>
          </Group>
        }
        size="md"
        radius="lg"
        overlayProps={{ backgroundOpacity: 0.45, blur: 2 }}
      >
        <Stack gap="md" mt="xs">
          <TextInput
            label="Controller Name"
            description="Friendly identifier for management"
            placeholder="e.g. Unit A-101 Controller"
            leftSection={<IconCpu size={16} />}
            value={formName}
            onChange={(e) => setFormName(e.currentTarget.value)}
            required
            radius="md"
          />

          <SimpleGrid cols={2}>
            <TextInput
              label="IP Address"
              placeholder="192.168.1.101"
              leftSection={<IconServer size={16} />}
              value={formIp}
              onChange={(e) => setFormIp(e.currentTarget.value)}
              required
              radius="md"
            />
            <NumberInput
              label="Port"
              placeholder="502"
              leftSection={<IconHash size={16} />}
              value={formPort}
              onChange={setFormPort}
              min={1}
              max={65535}
              required
              radius="md"
            />
          </SimpleGrid>

          <SimpleGrid cols={2}>
            <NumberInput
              label="Modbus Unit ID (Slave)"
              placeholder="1"
              leftSection={<IconId size={16} />}
              value={formUnitId}
              onChange={setFormUnitId}
              min={1}
              max={247}
              required
              radius="md"
            />
            <Select
              label="Status" placeholder="Status"
              leftSection={<IconActivity size={16} />}
              value={formStatus}
              onChange={(v) => setFormStatus(v || "Active")}
              data={[
                { value: "Active", label: "Active (အသုံးပြုမည်)" },
                { value: "Inactive", label: "Inactive (ရပ်နားထားမည်)" },
              ]}
              radius="md"
            />
          </SimpleGrid>

          <Select
            label="Assigned Condo Unit (အခန်းသတ်မှတ်ရန်)"
            description="Select which apartment unit can control this controller from the mobile app"
            placeholder="Select a unit or leave unassigned"
            leftSection={<IconHome size={16} />}
            value={formCondoUnitId || ""}
            onChange={(v) => setFormCondoUnitId(v || null)}
            data={unitSelectOptions}
            searchable
            clearable
            radius="md"
          />

          <Divider my="xs" />

          <Group justify="flex-end">
            <Button variant="default" onClick={() => setControllerModalOpen(false)} radius="md">
              Cancel
            </Button>
            <Button color="blue" onClick={handleSaveController} loading={savingController} radius="md">
              {editingController ? "Save Changes" : "Create Controller"}
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* ── Coils / Devices Management Modal ─────────────────────────────────── */}
      <Modal
        opened={coilsModalOpen}
        onClose={() => setCoilsModalOpen(false)}
        title={
          <Group gap="sm">
            <ThemeIcon color="indigo" variant="light" size={36} radius="md">
              <IconAdjustments size={20} />
            </ThemeIcon>
            <div>
              <Text fw={700} size="md" c="#014F86">
                Manage 8 Output Channels (Coil Registers)
              </Text>
              {activeController && (
                <Text size="xs" c="dimmed">
                  {activeController.name} · {activeController.ip}:{activeController.port} (Unit ID: {activeController.unitId})
                </Text>
              )}
            </div>
          </Group>
        }
        size="xl"
        radius="lg"
      >
        <Stack gap="md">
          {/* Action Header */}
          <Group justify="space-between" align="center" wrap="wrap">
            <Text size="sm" c="dimmed">
              Output channels for lights, AC, fans, etc. You can test live ON/OFF switching below.
            </Text>
            <Group gap="xs">
              <Button
                size="xs"
                variant="light"
                color="indigo"
                leftSection={<IconSparkles size={14} />}
                onClick={handleBatchGenerate}
                loading={batchLoading}
                radius="md"
              >
                Auto-generate 8 Standard Coils
              </Button>
              <Button size="xs" color="blue" leftSection={<IconPlus size={14} />} onClick={openAddDevice} radius="md">
                Add Channel / Coil
              </Button>
            </Group>
          </Group>

          {activeController?.devices?.length === 0 ? (
            <Center p={40}>
              <Stack align="center" gap="xs">
                <ThemeIcon size={54} radius="xl" color="gray" variant="light">
                  <IconLayersLinked size={30} />
                </ThemeIcon>
                <Text size="md" fw={600}>
                  No coils mapped yet
                </Text>
                <Text size="sm" c="dimmed" ta="center">
                  Click &quot;Auto-generate 8 Standard Coils&quot; to instantly populate channels 1 to 8, or add them individually.
                </Text>
                <Button
                  size="sm"
                  variant="filled"
                  color="indigo"
                  leftSection={<IconSparkles size={16} />}
                  onClick={handleBatchGenerate}
                  loading={batchLoading}
                  mt="sm"
                  radius="md"
                >
                  Auto-generate 8 Standard Coils
                </Button>
              </Stack>
            </Center>
          ) : (
            <Table.ScrollContainer minWidth={600}>
              <Table verticalSpacing="sm" highlightOnHover>
                <Table.Thead bg="#F1F5F9">
                  <Table.Tr>
                    <Table.Th>Channel / Coil</Table.Th>
                    <Table.Th>Device Name</Table.Th>
                    <Table.Th>Type</Table.Th>
                    <Table.Th>Reported State</Table.Th>
                    <Table.Th>Live Test (Write & Verify)</Table.Th>
                    <Table.Th style={{ textAlign: "right" }}>Actions</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {activeController?.devices?.map((d) => {
                    const devColor = getDeviceColor(d.icon);
                    return (
                      <Table.Tr key={d.id}>
                        <Table.Td>
                          <Badge variant="filled" color="dark" size="sm" radius="sm">
                            Coil {d.coilAddress}
                          </Badge>
                        </Table.Td>

                        <Table.Td>
                          <Group gap="xs">
                            <ThemeIcon
                              size={30}
                              radius="md"
                              color={devColor}
                              variant={d.reportedState ? "filled" : "light"}
                            >
                              {getDeviceIcon(d.icon, 16)}
                            </ThemeIcon>
                            <Text fw={600} size="sm">
                              {d.name}
                            </Text>
                          </Group>
                        </Table.Td>

                        <Table.Td>
                          <Badge variant="light" color={devColor} size="xs" tt="capitalize">
                            {d.icon}
                          </Badge>
                        </Table.Td>

                        <Table.Td>
                          <Badge color={d.reportedState ? "green" : "gray"} variant="filled" size="sm">
                            {d.reportedState ? "● ON" : "○ OFF"}
                          </Badge>
                        </Table.Td>

                        <Table.Td>
                          <Group gap="xs">
                            <Switch
                              checked={d.reportedState}
                              disabled={testingDeviceId === d.id}
                              onChange={() => handleTestCoil(d)}
                              color="green"
                              size="md"
                            />
                            {testingDeviceId === d.id && <Loader size="xs" color="blue" />}
                          </Group>
                        </Table.Td>

                        <Table.Td style={{ textAlign: "right" }}>
                          <Group gap={6} justify="flex-end">
                            <ActionIcon variant="light" color="blue" size="sm" radius="md" onClick={() => openEditDevice(d)}>
                              <IconEdit size={14} />
                            </ActionIcon>
                            <ActionIcon variant="light" color="red" size="sm" radius="md" onClick={() => handleDeleteDevice(d)}>
                              <IconTrash size={14} />
                            </ActionIcon>
                          </Group>
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}

          <Divider my="xs" />

          <Group justify="flex-end">
            <Button variant="default" onClick={() => setCoilsModalOpen(false)} radius="md">
              Close
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* ── Add / Edit Device (Coil) Modal ───────────────────────────────────── */}
      <Modal
        opened={deviceModalOpen}
        onClose={() => setDeviceModalOpen(false)}
        title={
          <Group gap="xs">
            <ThemeIcon color="blue" variant="light" size={30} radius="md">
              <IconBulb size={18} />
            </ThemeIcon>
            <Text fw={700} c="#014F86">
              {editingDevice ? "Edit Coil Device" : "Add Coil Device"}
            </Text>
          </Group>
        }
        size="sm"
        radius="lg"
      >
        <Stack gap="md" mt="xs">
          <TextInput
            label="Device Name"
            placeholder="e.g. ဧည့်ခန်း မီး (Living Room Light), AC, Fan 1"
            value={deviceName}
            onChange={(e) => setDeviceName(e.currentTarget.value)}
            required
            radius="md"
          />

          <NumberInput
            label="Modbus Coil Address (0-based)"
            description="Address 0 = Channel 1 relay output"
            placeholder="0"
            value={deviceCoilAddr}
            onChange={setDeviceCoilAddr}
            min={0}
            max={65535}
            required
            radius="md"
          />

          {/* Quick preset chips for 8 coils */}
          <Box>
            <Text size="xs" c="dimmed" mb={6} fw={600}>
              Quick Address Presets (Channels 1–8):
            </Text>
            <Group gap={6}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((addr) => (
                <Button
                  key={addr}
                  size="compact-xs"
                  variant={Number(deviceCoilAddr) === addr ? "filled" : "light"}
                  color="blue"
                  radius="sm"
                  onClick={() => setDeviceCoilAddr(addr)}
                >
                  Coil {addr}
                </Button>
              ))}
            </Group>
          </Box>

          <Select
            label="Device Icon" placeholder="Device Icon"
            value={deviceIcon}
            onChange={(v) => setDeviceIcon(v || "lightbulb")}
            data={ICON_OPTIONS.map((item) => ({ value: item.value, label: item.label }))}
            radius="md"
          />

          <Select
            label="Status" placeholder="Status"
            value={deviceStatus}
            onChange={(v) => setDeviceStatus(v || "Active")}
            data={[
              { value: "Active", label: "Active" },
              { value: "Inactive", label: "Inactive" },
            ]}
            radius="md"
          />

          <Divider my="xs" />

          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeviceModalOpen(false)} radius="md">
              Cancel
            </Button>
            <Button color="blue" onClick={handleSaveDevice} loading={savingDevice} radius="md">
              {editingDevice ? "Save Changes" : "Add Coil"}
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* ── Command Audit Logs Modal ─────────────────────────────────────────── */}
      <Modal
        opened={logsModalOpen}
        onClose={() => setLogsModalOpen(false)}
        title={
          <Group gap="sm">
            <ThemeIcon color="gray" variant="light" size={32} radius="md">
              <IconHistory size={18} />
            </ThemeIcon>
            <div>
              <Text fw={700} c="#014F86">
                Command Audit Logs
              </Text>
              {activeController && (
                <Text size="xs" c="dimmed">
                  {activeController.name} ({activeController.ip})
                </Text>
              )}
            </div>
          </Group>
        }
        size="xl"
        radius="lg"
      >
        <Stack gap="md">
          {logsLoading ? (
            <Center p={30}>
              <Loader size="md" />
            </Center>
          ) : logs.length === 0 ? (
            <Center p={30}>
              <Text c="dimmed">No command audit logs found for this controller.</Text>
            </Center>
          ) : (
            <Table.ScrollContainer minWidth={650}>
              <Table verticalSpacing="xs" highlightOnHover>
                <Table.Thead bg="#F1F5F9">
                  <Table.Tr>
                    <Table.Th>Timestamp</Table.Th>
                    <Table.Th>Device</Table.Th>
                    <Table.Th>Command</Table.Th>
                    <Table.Th>Result</Table.Th>
                    <Table.Th>Details / Error</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {logs.map((log) => (
                    <Table.Tr key={log.id}>
                      <Table.Td>
                        <Text size="xs">{appDayjs(log.executedAt).format("YYYY-MM-DD hh:mm:ss A")}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" fw={600}>
                          {log.device?.name || "Unknown Device"}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Badge size="xs" color={log.command ? "green" : "gray"}>
                          {log.command ? "TURN ON" : "TURN OFF"}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Badge
                          size="xs"
                          color={
                            log.result === "succeeded"
                              ? "green"
                              : log.result === "verification_failed"
                              ? "orange"
                              : "red"
                          }
                        >
                          {log.result}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" c={log.errorMessage ? "red" : "dimmed"}>
                          {log.errorMessage || "Completed & Verified"}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}

          <Group justify="flex-end">
            <Button variant="default" onClick={() => setLogsModalOpen(false)} radius="md">
              Close
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
