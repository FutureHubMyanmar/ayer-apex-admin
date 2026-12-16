"use client";

import { useEffect, type ReactNode } from "react";
import { Button, Grid, Group, Loader, Center, NumberInput, Paper, Select, Stack, Switch, Text, Textarea, TextInput, Title } from "@mantine/core";
import { useForm, type UseFormReturnType } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { IconChevronLeft, IconDeviceFloppy } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/client/api";
import { useTranslation } from "@/hooks/useTranslation";

export type SettingField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "switch";
  options?: string[];
  default?: string | number | boolean;
  description?: string;
  span?: number;
};

export function SettingsForm({
  settingKey,
  title,
  subtitle,
  fields,
  renderFields,
}: {
  settingKey: string;
  title: { en: string; mm: string };
  subtitle: { en: string; mm: string };
  fields: SettingField[];
  renderFields?: (form: UseFormReturnType<Record<string, any>>, language: "en" | "mm") => ReactNode;
}) {
  const { lang } = useTranslation();
  const l = lang === "mm" ? "mm" : "en";
  const qc = useQueryClient();
  const defaults = Object.fromEntries(fields.map((f) => [f.name, f.default ?? (f.type === "switch" ? false : f.type === "number" ? 0 : "")]));
  const form = useForm<Record<string, any>>({ initialValues: defaults });

  const query = useQuery({
    queryKey: ["settings", settingKey],
    queryFn: () => api<Record<string, unknown>>(`/api/settings/${settingKey}`),
  });

  useEffect(() => {
    if (query.data) {
      form.setValues({ ...defaults, ...query.data });
      form.resetDirty();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);

  const save = useMutation({
    mutationFn: (values: Record<string, unknown>) => api(`/api/settings/${settingKey}`, { method: "PUT", json: values }),
    onSuccess: () => {
      // Currency changes affect every formatted amount
      qc.invalidateQueries();
      notifications.show({ color: "green", title: "Saved", message: "Settings updated." });
      form.resetDirty();
    },
    onError: (e: Error) => notifications.show({ color: "red", title: "Could not save", message: e.message }),
  });

  return (
    <Stack gap="xl" p="md">
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#b0163f">{title[l]}</Title>
          <Text c="dimmed" size="sm">{subtitle[l]}</Text>
        </Stack>
        <Button component={Link} href="/dashboard/settings" variant="subtle" leftSection={<IconChevronLeft size={16} />} color="gray">
          {l === "mm" ? "ဆက်တင်များစာမျက်နှာသို့ ပြန်သွားရန်" : "Back to Settings"}
        </Button>
      </Group>

      <Paper p={renderFields ? { base: "md", sm: "lg" } : "xl"} radius="md" withBorder shadow="sm">
        {query.isLoading ? (
          <Center py="xl"><Loader color="#b0163f" /></Center>
        ) : (
          <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
            {renderFields ? renderFields(form, l) : <Grid>
              {fields.map((f) => (
                <Grid.Col key={f.name} span={{ base: 12, sm: f.span ?? (f.type === "textarea" || f.type === "switch" ? 12 : 6) }}>
                  {f.type === "textarea" ? (
                    <Textarea label={f.label} placeholder={f.label} description={f.description} autosize minRows={3} {...form.getInputProps(f.name)} />
                  ) : f.type === "number" ? (
                    <NumberInput label={f.label} placeholder={f.label} description={f.description} {...form.getInputProps(f.name)} />
                  ) : f.type === "select" ? (
                    <Select label={f.label} placeholder={f.label} description={f.description} data={f.options ?? []} {...form.getInputProps(f.name)} />
                  ) : f.type === "switch" ? (
                    <Switch color="var(--ayer-accent)" label={f.label} description={f.description} {...form.getInputProps(f.name, { type: "checkbox" })} />
                  ) : (
                    <TextInput label={f.label} placeholder={f.label} description={f.description} {...form.getInputProps(f.name)} />
                  )}
                </Grid.Col>
              ))}
            </Grid>}
            <Group justify="flex-end" mt="xl">
              <Button type="submit" color="#b0163f" leftSection={<IconDeviceFloppy size={16} />} loading={save.isPending} disabled={!form.isDirty()}>
                {l === "mm" ? "သိမ်းဆည်းမည်" : "Save Changes"}
              </Button>
            </Group>
          </form>
        )}
      </Paper>
    </Stack>
  );
}
