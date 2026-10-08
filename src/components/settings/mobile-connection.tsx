"use client";

import { useQuery } from "@tanstack/react-query";
import { ActionIcon, Box, CopyButton, Group, List, Paper, Stack, Text, Title, Tooltip } from "@mantine/core";
import { IconCheck, IconCopy, IconDeviceMobile } from "@tabler/icons-react";
import { api } from "@/lib/client/api";

type Info = { port: string; addresses: { name: string; url: string }[] };

/** Settings card telling the office which server address to give residents for the mobile app. */
export function MobileConnection() {
  const { data, isLoading } = useQuery({ queryKey: ["server-info"], queryFn: () => api<Info>("/api/server-info") });

  return (
    <Paper p="lg" radius="md" withBorder shadow="sm" id="mobile-app">
      <Stack gap="md">
        <Group gap="xs">
          <IconDeviceMobile size={22} color="#014F86" />
          <Title order={4}>Mobile App Connection</Title>
        </Group>
        <Text size="sm" c="dimmed">
          Residents enter this address under &quot;Set server address&quot; on the app&apos;s login screen. Their phone must be on the same Wi-Fi /
          network as this computer.
        </Text>
        {isLoading ? (
          <Text size="sm" c="dimmed">Loading…</Text>
        ) : !data?.addresses.length ? (
          <Text size="sm" c="red">This computer is not connected to a network.</Text>
        ) : (
          <Stack gap={6}>
            {data.addresses.map((a) => (
              <Group key={a.url} gap="xs" wrap="nowrap">
                <Box style={{ fontFamily: "monospace", fontSize: 18, fontWeight: 700, color: "#014F86" }}>{a.url}</Box>
                <CopyButton value={a.url}>
                  {({ copied, copy }) => (
                    <Tooltip label={copied ? "Copied" : "Copy"}>
                      <ActionIcon variant="subtle" color={copied ? "teal" : "gray"} onClick={copy}>
                        {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                      </ActionIcon>
                    </Tooltip>
                  )}
                </CopyButton>
                <Text size="xs" c="dimmed">{a.name}</Text>
              </Group>
            ))}
          </Stack>
        )}
        <List size="xs" c="dimmed" spacing={2}>
          <List.Item>If the phone can&apos;t connect, allow &quot;Sky Heaven Admin&quot; through Windows Firewall (Private networks).</List.Item>
          <List.Item>Each resident also needs a Mobile App Password, set on the Residents page.</List.Item>
        </List>
      </Stack>
    </Paper>
  );
}
