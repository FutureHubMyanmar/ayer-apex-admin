"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useEffect, useRef, useState } from "react";
import { Title, Paper, Stack, Text, Button, Center, Group, Box, ActionIcon, SimpleGrid, Tooltip, Alert } from "@mantine/core";
import { IconVideo, IconPhone, IconMicrophone, IconMicrophoneOff, IconVideoOff, IconPhoneOff, IconInfoCircle } from "@tabler/icons-react";
import { useResourceList } from "@/lib/client/use-resource";

/** Quick-connect desks and the staff department that answers each one */
const DESKS = [
  { label: "Front Desk", department: "Customer Service" },
  { label: "Security HQ", department: "Security" },
  { label: "Maintenance Dept", department: "Maintenance" },
];

export default function VideoCallPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intercomStatus, setIntercomStatus] = useState<"checking" | "unavailable" | "error">("checking");
  const staff = useResourceList("staff").rows;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/intercom/status", { cache: "no-store", signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error("Intercom status unavailable"); return response.json(); })
      .then(() => setIntercomStatus("unavailable"))
      .catch(() => { if (!controller.signal.aborted) setIntercomStatus("error"); });
    return () => controller.abort();
  }, []);

  // Stop the camera when leaving the page
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  const startCamera = async () => {
    setError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      s.getAudioTracks().forEach((t) => (t.enabled = micOn));
      setStream(s);
    } catch (e) {
      setError((e as Error).name === "NotAllowedError" ? "Camera permission was denied. Allow it in the browser's address bar." : "No camera / microphone found on this computer.");
    }
  };
  const stopCamera = () => {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
  };
  const toggleMic = () => {
    const next = !micOn;
    stream?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
  };

  return (
    <Stack gap="xl">
      <VisitorBreadcrumb title="Video Communication" />
      <Stack gap={0}>
        <Title order={2} c="#b0163f">Video Communication</Title>
        <Text c="dimmed" size="sm">Connect with residents or staff via secure video and audio calls.</Text>
      </Stack>

      <Alert color="blue" variant="light" icon={<IconInfoCircle size={16} />}>
        Video calls with residents and the gate intercom will be available once the intercom service is connected. You can test your camera and
        microphone here, and call the departments below by phone.
        <Text size="sm" mt="xs">{intercomStatus === "checking" ? "Checking intercom status…" : intercomStatus === "error" ? "Intercom status could not be checked for this account." : "Intercom service is not connected."}</Text>
      </Alert>

      <Paper p="xl" radius="md" withBorder shadow="lg" style={{ backgroundColor: "#141517", minHeight: "600px", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {stream ? (
          <video ref={videoRef} autoPlay playsInline muted style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Center>
            <Stack align="center" gap="xl">
              <div style={{ position: "relative" }}>
                <IconVideo size={100} color="#2c2e33" />
                <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}>
                  <IconVideoOff size={40} color="var(--mantine-color-red-6)" />
                </div>
              </div>
              <div style={{ textAlign: "center" }}>
                <Text fw={700} size="xl" c="white">Camera is currently disabled</Text>
                <Text c={error ? "red.4" : "dimmed"} size="sm">{error ?? "Press the camera button to start the video stream"}</Text>
              </div>
            </Stack>
          </Center>
        )}

        <Box style={{ position: "absolute", bottom: "40px", left: "0", right: "0" }}>
          <Group justify="center" gap="lg">
            <Tooltip label={micOn ? "Mute microphone" : "Unmute microphone"}>
              <ActionIcon variant="filled" color={micOn ? "dark.6" : "red.8"} radius="xl" size={60} style={{ border: "1px solid #373a40" }} onClick={toggleMic}>
                {micOn ? <IconMicrophone size={28} /> : <IconMicrophoneOff size={28} />}
              </ActionIcon>
            </Tooltip>
            <Tooltip label={stream ? "Turn camera off" : "Turn camera on"}>
              <ActionIcon variant="filled" color={stream ? "blue.7" : "dark.6"} radius="xl" size={60} style={{ border: "1px solid #373a40" }} onClick={stream ? stopCamera : startCamera}>
                {stream ? <IconVideo size={28} /> : <IconVideoOff size={28} />}
              </ActionIcon>
            </Tooltip>
            <Tooltip label="End">
              <ActionIcon variant="filled" color="red.8" radius="xl" size={64} disabled={!stream} onClick={stopCamera}>
                <IconPhoneOff size={32} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Box>
      </Paper>

      <Paper p="lg" radius="md" withBorder shadow="sm">
        <Title order={4} mb="lg">Quick Connect Services</Title>
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
          {DESKS.map((desk) => {
            // First active staff member of that department who has a phone number
            const person = staff.find((s) => s.dept === desk.department && s.status === "Active" && s.phone && s.phone !== "-");
            const tel = person ? String(person.phone).replace(/[^\d+]/g, "") : null;
            return (
              <Tooltip key={desk.label} label={person ? `${person.name} · ${person.phone}` : `No ${desk.department} staff with a phone number`}>
                <Button
                  component={tel ? "a" : "button"}
                  href={tel ? `tel:${tel}` : undefined}
                  disabled={!tel}
                  variant="light"
                  color="#b0163f"
                  size="lg"
                  radius="md"
                  leftSection={<IconPhone size={20} />}
                >
                  {desk.label}
                </Button>
              </Tooltip>
            );
          })}
        </SimpleGrid>
      </Paper>
    </Stack>
  );
}
