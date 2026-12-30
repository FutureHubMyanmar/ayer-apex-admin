"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import dashboard from "@/components/dashboard/menu-dashboard.module.css";
import { useEffect, useState } from "react";
import { setupUrl } from "./setup-url";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert, Autocomplete, Badge, Button, Group, MultiSelect, NumberInput, Paper, PasswordInput, Select,
  Stack, Switch, Table, Text, TextInput, Title,
} from "@mantine/core";
import { IconChevronDown, IconChevronUp, IconHistory, IconLink, IconPlus, IconTrash } from "@tabler/icons-react";
import styles from "./hub-panels.module.css";
import { notifications } from "@mantine/notifications";
import Link from "next/link";
import { SectionCard } from "@/components/ui/section-card";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MatterCommandView, MatterCoolingCommand, AquaraDeviceView, MatterHubView, MatterPairJobView, MatterPairPhase } from "@/lib/aquara-contracts";
import { groupByMobileRoom, hasDirectCooling16, mobileDeviceName } from "@/lib/aquara-contracts";
import { formatAppTime } from "@/lib/date-time";
import { api } from "@/lib/client/api";

type SetupData = { hubs: MatterHubView[]; units: { value: string; label: string }[] };

function newCommandId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
}

const pairingStatus: Record<MatterPairPhase, string> = {
  discovering: "Looking for the hub on your local network…",
  connecting: "Hub found. Establishing a secure Matter connection…",
  importing: "Hub paired. Importing devices…",
};

function renameValue(device: AquaraDeviceView) {
  return device.name === device.sourceName ? "" : device.name;
}

function RenameCell({ device, busy, save }: {
  device: AquaraDeviceView;
  busy: boolean;
  save: (name: string) => void;
}) {
  const initial = renameValue(device);
  const [value, setValue] = useState(initial);
  return (
    <form onSubmit={event => {
      event.preventDefault();
      if (!busy && value.trim() !== initial) save(mobileDeviceName(value, device.sourceName ?? device.name));
    }}>
      <Group gap={8} wrap="nowrap" miw={220}>
        <TextInput size="xs" aria-label={`Rename endpoint ${device.endpointId} for mobile`}
          placeholder="Use original" value={value} maxLength={120} flex={1} miw={0} disabled={busy}
          onChange={event => setValue(event.currentTarget.value)}
          onKeyDown={event => { if (event.key === "Escape") setValue(initial); }} />
        {value.trim() !== initial && (
          <Button data-page-action="edit" size="sm" type="submit" disabled={busy} style={{ flexShrink: 0 }}>Save</Button>
        )}
      </Group>
    </form>
  );
}

function MobileGroups({ hub, busy, run }: {
  hub: MatterHubView;
  busy: boolean;
  run: (key: string, work: () => Promise<void>) => Promise<void>;
}) {
  const [room, setRoom] = useState("");
  const [name, setName] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [edit, setEdit] = useState<{ room: string | null; group: string | null; count: number; newName: string | null } | null>(null);
  const kind = edit?.group ? "group" : "room";
  const currentName = edit?.group ?? edit?.room;
  const actions = (room: string | null, group: string | null, count: number) => (
    <Group gap={4}>
      <Button size="compact-xs" variant="subtle" disabled={busy}
        component={Link} href={setupUrl(hub.id) + "&" + new URLSearchParams({ editLayout: group ? "group" : "room", room: room ?? "", group: group ?? "" })}>Edit {group ? "group" : "room"}</Button>
      <Button size="compact-xs" variant="subtle" color="red" disabled={busy}
        onClick={() => setEdit({ room, group, count, newName: null })}>Delete {group ? "group" : "room"}</Button>
    </Group>
  );
  const applyEdit = () => {
    if (!edit) return;
    void run("layout", async () => {
      await api(`/api/aquara/${hub.id}/devices`, { method: "PATCH", json: edit });
      setEdit(null);
      setRoom("");
      setName("");
      setIds([]);
      notifications.show({ color: "teal", message: edit.newName ? `Renamed ${currentName} to ${edit.newName.trim()}.` : `Deleted ${currentName}.` });
    });
  };
  const rooms = groupByMobileRoom(hub.devices);
  const groups = rooms.find(item => item.name === (room.trim() || null))?.groups ?? [];
  const options = hub.devices.map(d => ({
    value: d.id,
    label: [d.name, `#${d.endpointId}`, d.condoUnit?.unitNumber, d.mobileRoom, d.mobileGroup].filter(Boolean).join(" · "),
  }));
  const selected = hub.devices.filter(d => ids.includes(d.id));
  const save = (mobileRoom: string | null | undefined, mobileGroup: string | null) => void run("group", async () => {
    await api(`/api/aquara/${hub.id}/devices`, { method: "PATCH", json: { deviceIds: ids, mobileRoom, mobileGroup } });
    setIds([]);
    setName("");
    const target = [mobileRoom, mobileGroup].filter(Boolean).join(" / ");
    notifications.show({ color: "teal", message: target ? `Assigned ${ids.length} to ${target}.`
      : mobileRoom === undefined ? "Ungrouped controls. Room assignments kept." : "Cleared mobile rooms and groups." });
  });
  return <Stack gap="xs" mb="md">
    <Group align="end" gap="sm">
      <Autocomplete label="Room name" placeholder="e.g. Meeting Room" data={rooms.flatMap(r => r.name ? [r.name] : [])}
        value={room} onChange={setRoom} maxLength={60} disabled={busy} clearable />
      <Autocomplete label="Group name (optional)" placeholder="e.g. TV or Aircon" data={groups.map(g => g.name)} value={name}
        onChange={setName} maxLength={60} disabled={busy} clearable />
      <MultiSelect label="Devices & scenes" placeholder={ids.length ? undefined : "Select controls"}
        data={options} searchable clearable value={ids} onChange={setIds} disabled={busy} flex={1} miw={240} />
      <Button disabled={busy || !ids.length || (!room.trim() && !name.trim())}
        onClick={() => save(room.trim() || null, name.trim() || null)}>{name.trim() ? "Assign group" : "Assign to room"}</Button>
      {selected.some(d => d.mobileGroup) && <Button variant="default" disabled={busy}
        onClick={() => save(undefined, null)}>Ungroup</Button>}
      {selected.some(d => d.mobileRoom) && <Button variant="subtle" disabled={busy}
        onClick={() => save(null, null)}>Clear room &amp; group</Button>}
    </Group>
    <Text size="xs" c="dimmed">Leave Group name blank to place controls directly in a room. Ungroup keeps each control in its room. These settings do not change resident access.</Text>
    {rooms.map(item => <Paper key={JSON.stringify(item.name)} withBorder p="sm" radius="md">
      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={600}>{item.name ?? "No room"}</Text>
          {item.name && actions(item.name, null, item.direct.length + item.groups.reduce((n, g) => n + g.members.length, 0))}
        </Group>
        {item.direct.length > 0 && <Group gap="xs">
          {item.direct.map(d => <Badge key={d.id} tt="none" variant="light">{d.name}</Badge>)}
        </Group>}
        {item.groups.map(group => <Group key={group.name} gap="xs">
          <Text fw={500} size="sm">{group.name}</Text>
          {group.members.map(d => <Badge key={d.id} tt="none" variant="light">{d.name}</Badge>)}
          <Button size="compact-xs" variant="subtle" disabled={busy} onClick={() => {
            setRoom(item.name ?? "");
            setName(group.name);
            setIds(group.members.map(d => d.id));
          }}>Select group</Button>
          {actions(item.name, group.name, group.members.length)}
        </Group>)}
      </Stack>
    </Paper>)}
    <ConfirmDeleteModal opened={edit?.newName === null} onClose={() => { if (!busy) setEdit(null); }} onConfirm={applyEdit}
      title={`Delete ${kind}?`} recordName={[edit?.room, edit?.group].filter(Boolean).join(" / ")}
      message={edit?.group ? (edit.room ? `Move all ${edit.count} controls directly into ${edit.room}?` : "Remove this group from its controls?")
        : `Clear this mobile room and its groups from ${edit?.count} controls?`}
      warning="Devices, scenes and condo unit assignments will be kept."
      confirmLabel={`Delete ${kind}`} cancelLabel="Cancel" closeLabel="Close" loading={busy} />
  </Stack>;
}

function RenameMobileLayout({ hub, room, group, count }: { hub: MatterHubView; room: string | null; group: string | null; count: number }) {
  const [originalCount] = useState(count);
  const [name, setName] = useState(group ?? room ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const router = useRouter();
  const back = setupUrl(hub.id);
  return <Stack><VisitorBreadcrumb items={[{ label: "Aqara Setup", href: back }, { label: group ? "Edit group" : "Edit room" }]} />
    <SectionCard title={group ?? room ?? hub.name}>
      <form onSubmit={async event => {
        event.preventDefault();
        if (busy || !name.trim() || name.trim() === (group ?? room)) return;
        setBusy(true);
        try {
          await api("/api/aquara/" + encodeURIComponent(hub.id) + "/devices", { method: "PATCH", json: { room, group, count: originalCount, newName: name.trim() } });
          await client.invalidateQueries({ queryKey: ["matter", "hubs"] });
          router.push(back);
        } catch (err) { setError((err as Error).message); setBusy(false); }
      }}><Stack>
        <TextInput label={group ? "Group name" : "Room name"} maxLength={60} required value={name} onChange={e => setName(e.currentTarget.value)} />
        {error && <Alert color="red">{error}</Alert>}
        <Group justify="flex-end"><Button component={Link} href={back} variant="default" disabled={busy}>Cancel</Button>
          <Button data-page-action="edit" type="submit" loading={busy} disabled={!name.trim() || name.trim() === (group ?? room)}>Save</Button></Group>
      </Stack></form>
    </SectionCard></Stack>;
}

function reportedDeviceState(device: AquaraDeviceView) {
  if (!device.available) return "Unavailable";
  if (device.cooling) {
    if (device.cooling.mode === "off") return "Off";
    if (device.cooling.mode === "cool") return "Cool";
    return device.cooling.mode === "other" ? "Other mode" : "Unknown";
  }
  if (!device.supportsOnOff) return "—";
  return device.reportedState === null ? "Unknown" : device.reportedState ? "On" : "Off";
}

function activityCommand(log: MatterCommandView) {
  const command = log.coolingCommand;
  if (command) return "mode" in command ? (command.mode === "cool" ? "Cool" : "Off") : `Set ${command.setpointCelsius} °C`;
  return log.command ? "On" : "Off";
}

export function AquaraSetup({ devicePage }: { devicePage?: { hubId: string; deviceId: string } }) {
  const router = useRouter();
  const client = useQueryClient();
  const params = useSearchParams();
  const selectedId = devicePage?.hubId ?? params.get("hub");
  const [busy, setBusy] = useState<string | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [openPanel, setOpenPanel] = useState<"devices" | "groups" | null>(null);
  const devicesOpen = openPanel === "devices";
  const groupsOpen = openPanel === "groups";
  const [removalTarget, setRemovalTarget] = useState<MatterHubView | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [forgetCode, setForgetCode] = useState<string | null>(null);
  const [pairJobId, setPairJobId] = useState<string | null>(null);
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [deviceName, setDeviceName] = useState("");
  const [deviceType, setDeviceType] = useState("child-device");
  const [coolingTemperature, setCoolingTemperature] = useState<number | string>("");
  const [cooling16SceneId, setCooling16SceneId] = useState<string | null>(null);
  const [deviceUnitId, setDeviceUnitId] = useState<string | null>(null);
  const [deviceEnabled, setDeviceEnabled] = useState(true);
  const [mobileOverride, setMobileOverride] = useState<boolean | null>(null);
  const data = useQuery({ queryKey: ["matter", "hubs"], queryFn: () => api<SetupData>("/api/aquara"), refetchInterval: 5000 });
  const hubs = data.data?.hubs ?? [];
  const units = [{ value: "", label: "Common area / unassigned" }, ...(data.data?.units ?? [])];
  const hub = hubs.find(item => item.id === selectedId) ?? (devicePage ? undefined : hubs[0]);
  const editingDevice = hub?.devices.find(device => device.id === editingDeviceId);
  const editingScene = editingDevice?.icon === "scene";
  const scenes = hub?.devices.filter(device => device.icon === "scene") ?? [];
  const coolingScenes = scenes.filter(scene => scene.status === "Active" && scene.supportsOnOff && (scene.condoUnitId ?? "") === (deviceUnitId ?? ""));
  const savedCooling16Scene = scenes.find(scene => scene.id === editingDevice?.cooling16SceneId && scene.status === "Active"
    && scene.supportsOnOff && scene.available && scene.condoUnitId === editingDevice?.condoUnitId);
  const directCooling16 = hasDirectCooling16(editingDevice?.cooling);
  const setpoint = editingDevice?.cooling?.setpoint;
  const targetOutsideRange = !!setpoint && typeof coolingTemperature === "number"
    && ((setpoint.minimum !== null && coolingTemperature < setpoint.minimum)
      || (setpoint.maximum !== null && coolingTemperature > setpoint.maximum));
  const pairing = hub?.pairingJob?.state === "running";
  const activity = useQuery({
    queryKey: ["matter", "activity", hub?.id],
    queryFn: () => api<{ logs: MatterCommandView[] }>(`/api/aquara/${hub!.id}/logs`),
    enabled: activityOpen && !!hub,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ["matter"] });
  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    try { await work(); }
    catch (error) { notifications.show({ color: "red", title: "Unable to complete", message: error instanceof Error ? error.message : "Request failed" }); }
    finally { await refresh(); setBusy(null); }
  };
  const openHubForm = (current?: MatterHubView) => {
    router.push(current ? `/dashboard/aquara/${encodeURIComponent(current.id)}/edit` : hub ? `/dashboard/aquara/create?hub=${encodeURIComponent(hub.id)}` : "/dashboard/aquara/create");
  };
  const pairHub = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hub || busy || hub.busy || pairing) return;
    const form = event.currentTarget;
    const setupCode = new FormData(form).get("setupCode");
    void run("pair", async () => {
      const job = await api<MatterPairJobView>(`/api/aquara/${hub.id}/pair`, { method: "POST", json: { setupCode } });
      setPairJobId(job.id);
      form.reset();
    });
  };
  const openDevice = (device: AquaraDeviceView) => {
    setEditingDeviceId(device.id);
    setDeviceName(renameValue(device));
    setDeviceType(device.icon === "scene" ? "scene" : "child-device");
    setDeviceUnitId(device.condoUnitId);
    setDeviceEnabled(device.status === "Active");
    setMobileOverride(null);
    setCoolingTemperature(device.cooling?.setpoint?.celsius ?? "");
    setCooling16SceneId(device.cooling16SceneId ?? null);
  };
  useEffect(() => {
    if (!devicePage || editingDeviceId || !hub) return;
    const device = hub.devices.find((item) => item.id === devicePage.deviceId);
    if (device) openDevice(device);
    // Initialize the editor only when the requested device has loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devicePage?.deviceId, editingDeviceId, hub]);
  const sendCooling16 = (device: AquaraDeviceView) => {
    if (directCooling16 && device.available) {
      sendCooling(device, { setpointCelsius: 16 });
      return;
    }
    if (!savedCooling16Scene) return;
    void run(`command:${device.id}`, async () => {
      const result = await api<{ status: string }>(`/api/aquara/${device.hubId}/test`, {
        method: "POST", json: { deviceId: savedCooling16Scene.id, on: true, requestId: newCommandId() },
      });
      if (result.status === "pending") notifications.show({ title: "Command pending", message: "Check Activity for the result." });
      else notifications.show({ color: "teal", title: "Hub accepted the 16°C scene", message: "Check the AC to confirm it responded." });
    });
  };
  const sendCooling = (device: AquaraDeviceView, cooling: MatterCoolingCommand) => {
    void run(`command:${device.id}`, async () => {
      const result = await api<{ status: string }>(`/api/aquara/${device.hubId}/test`, {
        method: "POST", json: { deviceId: device.id, cooling, requestId: newCommandId() },
      });
      if (result.status === "pending") {
        notifications.show({ title: "Command pending", message: "Check Activity for the result." });
        return;
      }
      notifications.show({ color: "teal", title: "Hub accepted the command",
        message: result.status === "succeeded" ? "The hub reported the requested setting. Check that the air conditioner responded." : "The hub did not confirm the requested setting. Check the air conditioner." });
    });
  };
  useEffect(() => {
    const job = hub?.pairingJob;
    if (!pairJobId || job?.id !== pairJobId || job.state === "running") return;
    setPairJobId(null);
    if (job.state === "done") {
      notifications.show({ color: job.warning ? "yellow" : "green", title: "Hub paired", message: job.warning ?? "Matter devices have been imported." });
    } else {
      notifications.show({ color: "red", title: "Pairing did not complete", message: job.error ?? "Open a new Matter pairing window and try again." });
    }
  }, [hub?.pairingJob, pairJobId]);
  const unpair = removalTarget?.hasPairing || !!removalTarget?.commissionedAt;
  const forget = forgetCode !== null;
  const codeMatches = forget && forgetCode.trim() === removalTarget?.code;
  const openRemoval = (target: MatterHubView, force = false) => {
    setRemovalTarget(target);
    setForgetCode(force ? "" : null);
    setRemoveOpen(true);
  };
  const removeHub = () => {
    if (!removalTarget || busy || (forget && !codeMatches)) return;
    void run("remove", async () => {
      const url = `/api/aquara/${removalTarget.id}`;
      if (forget) {
        await api(`${url}/forget`, { method: "POST", json: { confirmationCode: forgetCode.trim(), commissionedAt: removalTarget.commissionedAt } });
        notifications.show({ color: "teal", title: "Pairing cleared", message: `Select Pair Hub to reconnect ${removalTarget.name}.` });
      } else {
        await api(unpair ? `${url}/unpair` : url, { method: unpair ? "POST" : "DELETE" });
      }
      setRemoveOpen(false);
      setEditingDeviceId(null);
      setPairJobId(null);
    });
  };

  if (!devicePage && params.has("editLayout")) {
    const roomName = params.get("room") || null;
    const groupName = params.get("group") || null;
    const room = hub && groupByMobileRoom(hub.devices).find(item => item.name === roomName);
    const count = groupName ? room?.groups.find(item => item.name === groupName)?.members.length
      : room && room.direct.length + room.groups.reduce((sum, item) => sum + item.members.length, 0);
    if (!hub || hub.id !== selectedId || !count) return data.isLoading ? <Text>Loading…</Text> : <RecordLoadPanel label={groupName ? "Group" : "Room"} list={setupUrl(hub?.id ?? null)} error={data.error} retry={() => void data.refetch()} />;
    return <RenameMobileLayout key={JSON.stringify([hub.id, roomName, groupName])} hub={hub} room={roomName} group={groupName} count={count} />;
  }

  return (
    <Stack gap="md" className={dashboard.page}>
      <VisitorBreadcrumb title={devicePage ? editingDevice?.name ?? "Device Settings" : "Aqara Setup"} />
      {!devicePage && <>
      <Group justify="space-between" align="flex-start">
        <Stack gap="xs">
          <Title order={1} size="h2">Aqara Setup</Title>
          <Text size="md" className={dashboard.heroDescription}>Connect Aqara Hub M3 over Matter and assign devices to rooms.</Text>
        </Stack>
        <Group>
          <Button data-page-action="create" leftSection={<IconPlus size={16} />} onClick={() => openHubForm()}>Add Hub</Button>
        </Group>
      </Group>
      {data.error && <Alert color="red">{data.error.message}</Alert>}
      {data.isLoading && <Text c="dimmed" role="status">Loading Aqara hubs…</Text>}
      {data.isSuccess && !hubs.length && <Paper withBorder radius="md" p="xl"><Text c="dimmed">Add an Aqara Hub M3 to start setting up your devices.</Text></Paper>}
      {hub && <Paper withBorder radius="md" p="md" key={hub.id}>
        <Group justify="space-between" align="flex-end" mb="md">
          <Select
            label="Hub"
            searchable
            allowDeselect={false}
            nothingFoundMessage="No matching hubs"
            disabled={!!busy}
            w={{ base: "100%", sm: 320 }}
            data={hubs.map(item => ({ value: item.id, label: item.name }))}
            value={hub.id}
            onChange={id => {
              if (id && id !== hub.id) {
                setOpenPanel(null);
                window.history.replaceState(null, "", setupUrl(id));
              }
            }}
          />
          <Group gap="xs" pb="xs">
            <Text size="sm" c="dimmed">{hub.model} · Matter</Text>
            <Badge color={hub.busy ? "gray.8" : hub.commissionedAt ? "teal" : "gray"}>
              {hub.busy ? hub.status === "Unpairing" ? "Unpairing…" : "Pairing…" : hub.commissionedAt ? "Paired" : "Unpaired"}
            </Badge>
          </Group>
        </Group>
        <Group justify="space-between" mb="md">
          <Text size="xs" className={dashboard.heroDescription}>Last hub response {hub.lastSeenAt ? formatAppTime(new Date(hub.lastSeenAt), "YYYY-MM-DD hh:mm A") : "—"}</Text>
          <Group gap="xs">
            {hub.commissionedAt && <Button variant={devicesOpen ? "light" : "subtle"} aria-expanded={devicesOpen} aria-controls="hub-devices"
              rightSection={devicesOpen ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
              onClick={() => setOpenPanel(devicesOpen ? null : "devices")}>
              Devices &amp; scenes ({hub.devices.length})
            </Button>}
            {hub.commissionedAt && <Button variant={groupsOpen ? "light" : "subtle"} aria-expanded={groupsOpen} aria-controls="hub-mobile-groups"
              rightSection={groupsOpen ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
              onClick={() => setOpenPanel(groupsOpen ? null : "groups")}>
              Mobile group
            </Button>}
            <Button variant="subtle" disabled={!!busy || hub.busy} onClick={() => openHubForm(hub)}>Edit Hub</Button>
            <Button variant={activityOpen ? "light" : "subtle"} leftSection={<IconHistory size={16} />}
              aria-expanded={activityOpen} aria-controls="hub-activity" onClick={() => setActivityOpen(open => !open)}>
              {activityOpen ? "Hide Activity" : "Activity"}
            </Button>
            <Button data-page-action="delete" variant="subtle" color="red" leftSection={<IconTrash size={15} />} loading={busy === "remove" && !forget} disabled={!!busy || hub.busy}
              onClick={() => openRemoval(hub)}>
              {hub.hasPairing || hub.commissionedAt ? "Unpair" : "Remove"}
            </Button>
            {hub.hasPairing && <Button variant="outline" color="red" disabled={!!busy || hub.busy}
              loading={busy === "remove" && forget} onClick={() => openRemoval(hub, true)}>Forget Hub</Button>}
          </Group>
        </Group>
        {!hub.commissionedAt && <form className={styles.pair} onSubmit={pairHub}>
          <div>
            <Title order={3} size="h4">Pair Aqara Hub M3</Title>
            <Text size="sm" mt={6} c="dimmed">In Aqara Home, open your Hub M3 and select <strong>Third-Party Matter Ecosystems</strong>. Keep the hub and server on the same local network.</Text>
          </div>
          <div className={styles.entry}>
            <PasswordInput name="setupCode" label="Matter Setup Code" placeholder="11 or 21 digits, or MT: QR payload"
              radius="md" required autoComplete="off" disabled={!!busy || hub.busy || pairing} />
            <Button data-page-action="edit" type="submit" radius="md" leftSection={<IconLink size={16} />} loading={busy === "pair" || pairing}
              disabled={!!busy || hub.busy}>Pair Hub</Button>
          </div>
        </form>}
        {pairing && hub.pairingJob && <Alert color="gray.8" mb="md">{pairingStatus[hub.pairingJob.phase]}</Alert>}
        {hub.pairingJob?.state === "failed" && <Alert color="red" mb="md">{hub.pairingJob.error}</Alert>}
        {activityOpen && <section id="hub-activity" className={styles.activity} aria-label="Device Activity">
          <Group justify="space-between" px="md" py="xs">
            <Title order={3} size="h4">Device Activity</Title>
            <Button variant="subtle" size="xs" loading={activity.isFetching} onClick={() => void activity.refetch()}>Refresh</Button>
          </Group>
          {activity.isLoading && <Text role="status" p="md" size="sm">Loading activity…</Text>}
          {activity.error && <Alert color="red">{activity.error.message}</Alert>}
          {activity.data?.logs.length === 0 && <Text p="md" size="sm" c="dimmed">No device commands yet.</Text>}
          {!!activity.data?.logs.length && <ul className={styles.logs} tabIndex={0} aria-label="Command history">
            {activity.data.logs.map(log => <li key={log.id}>
              <div className={styles.command}>
                <strong>{log.deviceName ?? log.device?.name ?? "Device"}</strong>
                <span>{activityCommand(log)}</span>
              </div>
              <time dateTime={log.executedAt}>{formatAppTime(new Date(log.executedAt), "YYYY-MM-DD hh:mm A")}</time>
              <Badge variant="light" color={log.result === "succeeded" ? "teal" : log.result === "failed" ? "red" : log.result === "acknowledged" ? "blue" : "orange"}>
                {log.result === "succeeded" ? "Hub reported setting" : log.result === "acknowledged" ? "Hub accepted" : log.result}
              </Badge>
              {log.errorMessage && <p>{log.errorMessage}</p>}
            </li>)}
          </ul>}
        </section>}
        {hub.commissionedAt && <section id="hub-mobile-groups" aria-label="Mobile group" hidden={!groupsOpen}>
          {hub.devices.length > 0 ? <MobileGroups hub={hub} busy={!!busy} run={run} /> :
            <Text size="sm" c="dimmed">No controls to group yet. Open Devices &amp; scenes and select Refresh Devices.</Text>}
        </section>}
        {hub.commissionedAt && <section id="hub-devices" aria-label="Devices and scenes" hidden={!devicesOpen}>
        <Group justify="space-between" mb="md">
          <Text size="sm" c="dimmed" flex={1}>Turn off Show on Mobile to hide a control from residents. Admin access stays unchanged. Only enabled, available controls assigned to a unit appear in the app.</Text>
          <Button variant="light" loading={busy === "sync"} disabled={!!busy} onClick={() => void run("sync", async () => {
            const result = await api<{ hub: MatterHubView }>(`/api/aquara/${hub.id}/devices/sync`, { method: "POST" });
            notifications.show({ color: "teal", message: `Refreshed ${result.hub.devices.length} items shared by this hub over Matter.` });
          })}>Refresh Devices</Button>
        </Group>
        {hub.devices.some(device => !device.condoUnitId) && <Alert color="yellow" mb="md">
          Unassigned devices and scenes are hidden on mobile. Use Edit Hub to assign them all to the default room, or select a device name to assign it individually.
        </Alert>}
        {!hub.devices.length ? <Text c="dimmed" size="sm">No scenes or child devices shared. Check the Matter bridging settings in Aqara Home, then refresh devices.</Text> : (
          <Table.ScrollContainer minWidth={1040}>
            <Table verticalSpacing="sm">
              <Table.Thead><Table.Tr><Table.Th>Name</Table.Th><Table.Th>Rename (Mobile)</Table.Th><Table.Th>Show on Mobile</Table.Th><Table.Th>Endpoint</Table.Th><Table.Th>Assigned Room</Table.Th><Table.Th>Hub Reported State</Table.Th><Table.Th>Status</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>
                {hub.devices.map(device => (
                  <Table.Tr key={device.id}>
                    <Table.Td>
                      <Group gap="xs" ml={device.parentEndpointId ? "md" : 0}>
                        <Button variant="subtle" color="gray.9" fw={500} px={0} h="auto" onClick={() => router.push(`/dashboard/aquara/${encodeURIComponent(device.hubId)}/devices/${encodeURIComponent(device.id)}`)}>{device.sourceName ?? device.name}</Button>
                        {device.icon === "scene" && <Badge variant="light" color="gray">Scene</Badge>}
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      <RenameCell key={device.name} device={device} busy={!!busy}
                        save={name => void run(device.id, async () => {
                          await api(`/api/aquara/${device.hubId}/devices/${device.id}`, { method: "PATCH", json: { name } });
                        })} />
                    </Table.Td>
                    <Table.Td>
                      <Switch size="md" onLabel="ON" offLabel="OFF" disabled={!!busy}
                        aria-label={`Show ${device.name} on mobile (endpoint ${device.endpointId})`}
                        checked={device.showOnMobile}
                        onChange={event => {
                          const showOnMobile = event.currentTarget.checked;
                          void run(device.id, async () => {
                            await api(`/api/aquara/${device.hubId}/devices/${device.id}`, {
                              method: "PATCH", json: { showOnMobile },
                            });
                            notifications.show({ color: "teal", message: `${device.name} · Show on Mobile ${showOnMobile ? "on" : "off"}` });
                          });
                        }} />
                    </Table.Td>
                    <Table.Td>{device.endpointId}</Table.Td>
                    <Table.Td>{units.find(unit => unit.value === (device.condoUnitId ?? ""))?.label ?? "Unassigned"}</Table.Td>
                    <Table.Td>{device.icon === "scene" && device.available ? "—" : <Badge color={device.available ? "gray.8" : "gray"}>{device.cooling && device.available ? `Mode: ${reportedDeviceState(device)}` : reportedDeviceState(device)}</Badge>}</Table.Td>
                    <Table.Td><Badge color={device.status === "Active" ? "teal" : "gray"}>{device.status === "Active" ? "Enabled" : "Disabled"}</Badge></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        </section>}
      </Paper>}

      </>}
      {devicePage && <>
        <Group justify="space-between"><Title order={1} size="h2">{editingDevice?.name ?? "Device Settings"}</Title><Button variant="default" onClick={() => router.push(setupUrl(devicePage.hubId))}>Back</Button></Group>
        <Paper withBorder p="lg" radius="md">
        {data.isLoading && <Text>Loading device…</Text>}
        {data.isError && <Alert color="red">Could not load this device. <Button variant="subtle" onClick={() => void data.refetch()}>Try again</Button></Alert>}
        {data.isSuccess && !editingDevice && !hub?.devices.some((item) => item.id === devicePage?.deviceId) && <RecordLoadPanel label="Device" list={setupUrl(hub?.id ?? null)} error={data.error} retry={() => void data.refetch()} />}
        {editingDevice && <Stack>
          <Text size="xs" c="dimmed">Reported by the hub: {editingDevice.sourceName ?? editingDevice.name} · Endpoint {editingDevice.endpointId}</Text>
          {editingDevice.cooling ? <Stack gap="xs">
            <Alert title="Infrared AC control">
              Try this AC in Aqara Home first. If it does not respond there, check the IR remote profile and the hub’s placement.
              Matter reports the setting stored by the hub. Check the AC itself to confirm it responded.
            </Alert>
            <Text size="sm">Hub-reported mode: {reportedDeviceState(editingDevice)}</Text>
            {!editingDevice.available && <Alert color="yellow">Refresh Devices to reconnect before sending a command.</Alert>}
            {editingDevice.cooling.canSetMode && <Group>
              <Button disabled={!!busy || !editingDevice.available || editingDevice.status !== "Active"} onClick={() => sendCooling(editingDevice, { mode: "cool" })}>Cool</Button>
              <Button variant="default" disabled={!!busy || !editingDevice.available || editingDevice.status !== "Active"} onClick={() => sendCooling(editingDevice, { mode: "off" })}>Off</Button>
            </Group>}
            {editingDevice.cooling.setpoint && <Group align="flex-end">
              <NumberInput label="Target temperature (°C)" description={editingDevice.cooling.setpoint.minimum !== null && editingDevice.cooling.setpoint.maximum !== null
                ? `Hub range: ${editingDevice.cooling.setpoint.minimum}–${editingDevice.cooling.setpoint.maximum} °C` : "Matter setpoint"}
                min={editingDevice.cooling.setpoint.minimum ?? undefined} max={editingDevice.cooling.setpoint.maximum ?? undefined}
                clampBehavior="none" error={targetOutsideRange ? "Outside the hub's direct range" : undefined}
                decimalScale={2} step={1} value={coolingTemperature} onChange={setCoolingTemperature} />
              <Button variant="light" disabled={!!busy || !editingDevice.available || editingDevice.status !== "Active" || typeof coolingTemperature !== "number" || targetOutsideRange}
                onClick={() => { if (typeof coolingTemperature === "number") sendCooling(editingDevice, { setpointCelsius: coolingTemperature }); }}>Set Temperature</Button>
            </Group>}
            <Group align="center">
              <Button variant="light" disabled={!!busy || editingDevice.status !== "Active" || (!(directCooling16 && editingDevice.available) && !savedCooling16Scene)}
                onClick={() => sendCooling16(editingDevice)}>Set 16°C</Button>
              {savedCooling16Scene && !(directCooling16 && editingDevice.available) && <Text size="xs" c="dimmed">Runs {savedCooling16Scene.name}</Text>}
            </Group>
            {!directCooling16 && <Select label="16°C Scene" placeholder="Select a shared scene" clearable
              data={coolingScenes.map(scene => ({ value: scene.id, label: scene.name }))}
              value={cooling16SceneId} onChange={setCooling16SceneId}
              description="Share a tested Cool 16°C scene from Aqara Home. Mark it as Scene and assign it to the same room as this AC, then select it here and save." />}
          </Stack> : editingDevice.supportsOnOff ? <Stack gap="xs">
            {!editingScene && <Text size="sm">Send a command to this device. The reported state may differ for IR remotes.</Text>}
            {!editingDevice.available && <Alert color="yellow">Refresh Devices to reconnect before sending a command.</Alert>}
            <Group>{(editingScene ? [true] : [true, false]).map(on => <Button key={String(on)} variant={on ? "filled" : "default"}
              disabled={!!busy || !editingDevice.available || editingDevice.status !== "Active"}
              onClick={() => void run(`command:${editingDevice.id}`, async () => {
                const result = await api<{ status: string }>(`/api/aquara/${editingDevice.hubId}/test`, { method: "POST", json: { deviceId: editingDevice.id, on, requestId: newCommandId() } });
                if (result.status === "pending") {
                  notifications.show({ title: "Command pending", message: "Check Activity for the result." });
                } else if (editingScene) {
                  notifications.show({ color: "teal", message: "Hub accepted the scene command. Check that the appliance responded." });
                } else {
                  notifications.show({ color: "teal", title: "Command acknowledged", message: result.status === "succeeded" ? `Reported state: ${on ? "ON" : "OFF"}.` : "The hub accepted the command. Appliance state is unconfirmed." });
                }
              })}>{editingScene ? "Run Scene" : on ? "Send On" : "Send Off"}</Button>)}</Group>
          </Stack> : <Text size="sm" c="dimmed">This endpoint does not expose On/Off or thermostat controls.</Text>}
          {(editingScene || (editingDevice.supportsOnOff && !editingDevice.cooling)) && <Select label="Type"
            description="Choose Scene for an Aqara Home scene shared over Matter."
            data={[{ value: "child-device", label: "Child Device" }, { value: "scene", label: "Scene" }]}
            value={deviceType} allowDeselect={false} onChange={value => { if (value) setDeviceType(value); }} />}
          <TextInput label="Rename (Mobile)" placeholder={editingDevice.sourceName ?? editingDevice.name} description="Leave blank to use the original name." value={deviceName} onChange={event => setDeviceName(event.currentTarget.value)} maxLength={120} />
          <Select label="Assigned Room" data={units} value={deviceUnitId ?? ""} allowDeselect={false} onChange={room => {
            setDeviceUnitId(room);
            setCooling16SceneId(null);
          }} />
          <Switch label="Enabled" checked={deviceEnabled} onChange={event => setDeviceEnabled(event.currentTarget.checked)} />
          <Switch label="Show on Mobile" description="Allow residents in the assigned unit to see and use this control. This does not change admin access."
            checked={mobileOverride ?? editingDevice.showOnMobile} onChange={event => setMobileOverride(event.currentTarget.checked)} />
          <Group justify="flex-end"><Button variant="default" onClick={() => router.push(setupUrl(devicePage.hubId))}>Close</Button><Button loading={busy === editingDevice.id} disabled={!!busy} onClick={() => {
            void run(editingDevice.id, async () => {
              const sceneSelected = deviceType === "scene";
              await api(`/api/aquara/${editingDevice.hubId}/devices/${editingDevice.id}`, {
                method: "PATCH",
                json: {
                  name: mobileDeviceName(deviceName, editingDevice.sourceName ?? editingDevice.name), condoUnitId: deviceUnitId || null, status: deviceEnabled ? "Active" : "Inactive",
                  ...(mobileOverride === null ? {} : { showOnMobile: mobileOverride }),
                  ...(editingDevice.cooling && !directCooling16 && cooling16SceneId !== (editingDevice.cooling16SceneId ?? null) ? { cooling16SceneId } : {}),
                  ...(sceneSelected === editingScene ? {} : { icon: sceneSelected ? "scene" : "lightbulb" }),
                },
              });
              router.push(setupUrl(devicePage.hubId));
            });
          }}>Save</Button></Group>
        </Stack>}
        </Paper>
      </>}
      <ConfirmDeleteModal
        opened={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onExitTransitionEnd={() => setRemovalTarget(null)}
        onConfirm={removeHub}
        loading={busy === "remove"}
        title={forget ? "Forget hub after reset?" : unpair ? "Unpair hub?" : "Remove hub?"}
        recordCode={removalTarget?.code}
        recordName={removalTarget?.name}
        message={forget ? "Use this only after a reset or when Unpair fails. Ayer Apex will keep this hub so you can pair it again."
          : unpair ? "Unpair this hub from Ayer Apex?" : "Remove this unpaired hub from Aqara Setup?"}
        warning={forget ? "This clears the server pairing, saved devices and room assignments without contacting the hub. If the hub was not reset, it may still have the old pairing."
          : unpair
          ? "Unpairing removes saved devices and room assignments for this hub. Pair it again to import its current devices."
          : "This action cannot be undone."}
        confirmLabel={forget ? "Forget Hub" : unpair ? "Unpair" : "Remove"}
        confirmDisabled={forget && !codeMatches}
        cancelLabel="Cancel"
        closeLabel="Close confirmation"
      >
        {forget && <TextInput label={`Type ${removalTarget?.code} to confirm`} value={forgetCode}
          autoComplete="off" spellCheck={false} disabled={busy === "remove"}
          onChange={event => setForgetCode(event.currentTarget.value)} />}
      </ConfirmDeleteModal>
    </Stack>
  );
}
