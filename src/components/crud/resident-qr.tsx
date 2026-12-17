"use client";

import { useEffect, useState } from "react";
import { Button, Center, Image, Modal, Stack, Text } from "@mantine/core";
import { IconQrcode } from "@tabler/icons-react";

export function ResidentQr({ id, name, className }: { id: string; name: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let image = "";
    let timer: ReturnType<typeof setTimeout>;
    async function load(attempt: number) {
      try {
        const res = await fetch("/api/residents/" + encodeURIComponent(id) + "/qr", {
          cache: "no-store", signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (res.status === 409 && attempt < 10) {
          setMessage("Preparing QR in HikCentral…");
          timer = setTimeout(() => void load(attempt + 1), 3000);
          return;
        }
        if (!res.ok) {
          const error = await res.json();
          if (!controller.signal.aborted) setMessage(error.error || "QR unavailable");
          return;
        }
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        if (!["image/png", "image/jpeg"].includes(blob.type)) throw new Error();
        image = URL.createObjectURL(blob);
        setUrl(image);
      } catch {
        if (!controller.signal.aborted) setMessage("Could not load the resident QR.");
      }
    }
    setMessage("Loading QR…");
    void load(0);
    return () => {
      controller.abort();
      clearTimeout(timer);
      if (image) URL.revokeObjectURL(image);
      setUrl("");
    };
  }, [id, open, retry]);
  return <>
    <Button className={className} variant="default" leftSection={<IconQrcode size={16} />} onClick={() => setOpen(true)}>Resident QR</Button>
    <Modal opened={open} onClose={() => setOpen(false)} title="Resident QR" centered size="md"
      styles={{ header: { background: "var(--ayer-accent)" } }}>
      <Stack align="center">
        <Text fw={600}>{name}</Text>
        {url ? <Center bg="white" w="100%" maw={320}><Image src={url} alt="Resident access QR" w="100%" fit="contain" /></Center>
          : <><Text role="status">{message}</Text><Button size="xs" color="var(--ayer-accent)" onClick={() => setRetry(n => n + 1)}>Refresh</Button></>}
      </Stack>
    </Modal>
  </>;
}
