"use client";

import { Button, Group, Paper, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import { IconFileSearch } from "@tabler/icons-react";
import Link from "next/link";
import { ApiError } from "@/lib/client/api";
import { useTranslation } from "@/hooks/useTranslation";

export function RecordLoadPanel({ label, error, list, retry }: {
  label: string; error: unknown; list: string; retry: () => void;
}) {
  const missing = error == null || (error instanceof ApiError && error.status === 404);
  const mm = useTranslation().lang === "mm";
  const title = missing
    ? (mm ? label + " မှတ်တမ်း မတွေ့ပါ" : label + " not found")
    : (mm ? "မှတ်တမ်းကို ဖွင့်၍မရပါ" : "Could not load this record");
  return <Paper withBorder radius="md" p="xl" w="100%" role="alert">
    <Stack align="center" justify="center" mih={220} gap="sm" ta="center">
      <ThemeIcon size={52} radius="xl" variant="light"><IconFileSearch size={28} aria-hidden /></ThemeIcon>
      <Title order={2} size="h3">{title}</Title>
      <Text c="dimmed">{missing
        ? (mm ? "စာရင်းသို့ ပြန်သွားပြီး မှတ်တမ်းတစ်ခုကို ရွေးပါ။" : "Return to the list to choose a record.")
        : (mm ? "ထပ်မံကြိုးစားပါ သို့မဟုတ် စာရင်းသို့ ပြန်သွားပါ။" : "Try loading it again or return to the list.")}</Text>
      <Group justify="center" mt="xs">
        {!missing && <Button onClick={retry}>{mm ? "ပြန်စမ်းရန်" : "Try again"}</Button>}
        <Button component={Link} href={list} variant={missing ? "filled" : "default"}>{mm ? "ပြန်သွားရန်" : "Go back"}</Button>
      </Group>
    </Stack>
  </Paper>;
}
