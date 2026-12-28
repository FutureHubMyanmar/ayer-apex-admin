"use client";

import { defaultLogoUrl, logoUploadLimit, publicBranding } from "@/lib/branding";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { Button, FileInput, Grid, Group, Loader, Center, NumberInput, Select, Switch, Textarea, TextInput } from "@mantine/core";
import { useForm, type UseFormReturnType } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { IconDeviceFloppy } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { SectionCard } from "@/components/ui/section-card";
import { api } from "@/lib/client/api";
import { useTranslation } from "@/hooks/useTranslation";

export type SettingField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "switch" | "color" | "logo";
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

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [resetLogo, setResetLogo] = useState(false);
  const [logoPreview, setLogoPreview] = useState("");
  const [logoError, setLogoError] = useState("");
  useEffect(() => {
    if (!logoFile) { setLogoPreview(""); return; }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);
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
    mutationFn: (values: Record<string, unknown>) => {
      const endpoint = "/api/settings/" + settingKey;
      if (settingKey !== "company-profile") return api(endpoint,{method:"PUT",json:values});
      const profile = {...values};
      delete profile.logoUrl;
      if (resetLogo) profile.logoUrl = "";
      if (!logoFile) return api(endpoint,{method:"PUT",json:profile});
      const body = new FormData();
      body.set("profile",JSON.stringify(profile));
      body.set("logo",logoFile);
      return api(endpoint,{method:"PUT",body});
    },
    onSuccess: (saved) => {
      if (settingKey === "company-profile") {
        qc.setQueryData(["branding"], publicBranding(saved));
        qc.setQueryData(["settings",settingKey], saved);
        setLogoFile(null);
        setResetLogo(false);
      }
      // Currency changes affect every formatted amount
      qc.invalidateQueries();
      notifications.show({ color: "green", title: "Saved", message: "Settings updated." });
      form.resetDirty();
    },
    onError: (e: Error) => notifications.show({ color: "red", title: "Could not save", message: e.message }),
  });

  const preview = settingKey === "company-profile" ? publicBranding(form.values) : null;
  return (
    <SettingsDetail title={title[l]} subtitle={subtitle[l]}>
      <SectionCard title={title[l]} variant="detail" iconTone="pink" icon={<IconDeviceFloppy size={18} />}>
        {query.isLoading ? (
          <Center py="xl"><Loader color="apex" /></Center>
        ) : query.isError ? (
          <div role="alert">Could not load settings. <Button onClick={() => void query.refetch()}>Retry</Button></div>
        ) : (
          <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
            {renderFields ? renderFields(form, l) : <Grid>
              {fields.map((f) => (
                <Grid.Col key={f.name} span={{ base: 12, sm: f.span ?? (f.type === "textarea" || f.type === "switch" ? 12 : 6) }}>
                  {f.type === "logo" ? (
                    <FileInput label={l === "mm" ? "ကုမ္ပဏီလိုဂို" : f.label} accept="image/png,image/jpeg,image/webp"
                      placeholder={l === "mm" ? "ပုံဖိုင်ရွေးပါ" : "Choose an image"} description="PNG, JPEG, WebP · 5 MB"
                      clearable disabled={save.isPending} value={logoFile} error={logoError || undefined} onChange={file => {
                        const invalid = file && (file.size > logoUploadLimit || !["image/png","image/jpeg","image/webp"].includes(file.type));
                        setLogoError(invalid ? "Choose a PNG, JPEG or WebP image of 5 MB or less." : "");
                        setLogoFile(invalid ? null : file);
                        if (file && !invalid) setResetLogo(false);
                      }} />
                  ) : f.type === "textarea" ? (
                    <Textarea label={f.label} placeholder={f.label} description={f.description} autosize minRows={3} {...form.getInputProps(f.name)} />
                  ) : f.type === "number" ? (
                    <NumberInput label={f.label} placeholder={f.label} description={f.description} {...form.getInputProps(f.name)} />
                  ) : f.type === "select" ? (
                    <Select label={f.label} placeholder={f.label} description={f.description} data={f.options ?? []} {...form.getInputProps(f.name)} />
                  ) : f.type === "switch" ? (
                    <Switch color="var(--ayer-accent)" label={f.label} description={f.description} {...form.getInputProps(f.name, { type: "checkbox" })} />
                  ) : (
                    <TextInput type={f.type} label={f.label} placeholder={f.label} description={f.description} {...form.getInputProps(f.name)} />
                  )}
                </Grid.Col>
              ))}
            </Grid>}
            {preview && <Group mt="lg" aria-label="Branding preview" style={{fontFamily:preview.fontFamily === "Default" ? "var(--ayer-ui-font)" : preview.fontFamily}}>
              <Image src={resetLogo ? defaultLogoUrl : logoPreview || preview.logoUrl} width={64} height={44} unoptimized alt="Logo preview" style={{objectFit:"contain"}} />
              <strong style={{color:preview.primaryColor}}>{preview.companyName}</strong>
              <span>Preview · မြန်မာ</span>
              <Button type="button" data-page-action="edit" variant="subtle" size="xs"
                disabled={save.isPending || resetLogo || (!logoFile && preview.logoUrl === defaultLogoUrl)}
                onClick={() => {
                  setLogoFile(null);
                  setLogoError("");
                  setResetLogo(preview.logoUrl !== defaultLogoUrl);
                }}>
                {l === "mm" ? "မူလလိုဂို ပြန်ထားရန်" : "Reset logo"}
              </Button>
            </Group>}
            <Group justify="flex-end" mt="xl">
              <Button data-page-action="edit" type="submit" color="apex" leftSection={<IconDeviceFloppy size={16} />} loading={save.isPending} disabled={(!form.isDirty() && !logoFile && !resetLogo) || !!logoError}>
                {l === "mm" ? "သိမ်းဆည်းမည်" : "Save Changes"}
              </Button>
            </Group>
          </form>
        )}
      </SectionCard>
    </SettingsDetail>
  );
}
