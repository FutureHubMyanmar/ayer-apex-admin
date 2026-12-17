"use client";

import { PageHeading } from "@/components/admin-ui/page-heading";
import { Fields } from "@/components/property/property-detail";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { integrationsLink } from "@/lib/menu-dashboards";
import { Alert, Button, FileInput, Group, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SectionCard } from "@/components/ui/section-card";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";

type Person = { id: string; code: string; name: string; hasCard: boolean; hasFace: boolean };
type Action = "create" | "find" | "face" | "qr";
const peoplePath = "/api/hikcentral/persons";
const timeFormat = "YYYY-MM-DDTHH:mm";

export function HikCentralPeople() {
  const mm = useTranslation().lang === "mm";
  const [lookup, setLookup] = useState("");
  const [person, setPerson] = useState<Person | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const busyRef = useRef(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [qr, setQr] = useState<{ url: string; extension: string } | null>(null);
  const [initialTimes] = useState(() => ({
    start: appDayjs().format(timeFormat),
    end: appDayjs().add(1, "day").format(timeFormat),
  }));

  useEffect(() => () => {
    if (qr) URL.revokeObjectURL(qr.url);
  }, [qr]);

  const perform = async (action: Action, run: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(action);
    setMessage(null);
    try {
      await run();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "HikCentral did not complete the request.", error: true });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const selectPerson = (next: Person) => {
    setPerson(next);
    setLookup(next.code);
    setPhoto(null);
    setQr(null);
  };

  const find = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void perform("find", async () => {
      setPerson(null);
      setPhoto(null);
      setQr(null);
      selectPerson(await api<Person>(peoplePath + "?" + new URLSearchParams({ code: lookup.trim() })));
    });
  };

  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();
    void perform("create", async () => {
      setPerson(null);
      setPhoto(null);
      setQr(null);
      setLookup(value("personCode"));
      const created = await api<Person>(peoplePath, { method: "POST", json: {
        personCode: value("personCode"), personGivenName: value("given"), personFamilyName: value("family"),
        cardNo: value("card"), beginTime: appDayjs(value("start")).toISOString(), endTime: appDayjs(value("end")).toISOString(),
      } });
      selectPerson(created);
      setMessage({ text: "Person created in HikCentral." });
    });
  };

  const uploadFace = () => {
    if (!person || !photo) return;
    if (photo.size > 2 * 1024 * 1024) {
      setMessage({ text: "Photo must be 2 MB or smaller.", error: true });
      return;
    }
    void perform("face", async () => {
      const result = await api<{ confirmed: boolean }>(peoplePath + "/" + encodeURIComponent(person.id) + "/face", {
        method: "POST", body: photo,
      });
      setPhoto(null);
      setPerson({ ...person, hasFace: result.confirmed });
      setMessage({
        text: result.confirmed ? "Face photo saved in HikCentral." : "HikCentral accepted the upload. Check the photo in the HikCentral Web Client.",
      });
    });
  };

  const requestQr = () => {
    if (!person) return;
    void perform("qr", async () => {
      setQr(null);
      const response = await fetch(peoplePath + "/" + encodeURIComponent(person.id) + "/qr", { cache: "no-store" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not load the Person QR");
      }
      const image = await response.blob();
      setQr({ url: URL.createObjectURL(image), extension: image.type === "image/jpeg" ? "jpg" : "png" });
    });
  };

  return <VisitorDetailLayout>
    <Stack gap="lg">
      <PageHeading title="HikCentral Persons" subtitle={mm ? "လူစာရင်း၊ မျက်နှာဓာတ်ပုံနှင့် QR ကုဒ်များကို စီမံရန်" : "Manage people, face photos and QR codes."}
        breadcrumb={<VisitorBreadcrumb items={[
        { label: mm ? "ဆက်တင်များ" : "Settings", href: "/dashboard/overview/settings" },
        { label: integrationsLink.label[mm ? 1 : 0], href: integrationsLink.href },
        { label: "HikCentral" },
      ]} />} />
      {message && <Alert color={message.error ? "red" : "green"} role={message.error ? "alert" : "status"}>{message.text}</Alert>}
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <SectionCard variant="detail" title="Add Person">
          <form onSubmit={create}>
            <Stack gap="sm">
              <TextInput name="personCode" label="Person code" required pattern="[A-Za-z0-9]{1,16}" maxLength={16} />
              <Group grow>
                <TextInput name="given" label="Given name" required maxLength={100} />
                <TextInput name="family" label="Family name" required maxLength={100} />
              </Group>
              <TextInput name="card" label="Card number" pattern="[A-Fa-f0-9]{1,32}" maxLength={32} />
              <TextInput name="start" label="Valid from (Myanmar time)" type="datetime-local" defaultValue={initialTimes.start} required />
              <TextInput name="end" label="Valid until (Myanmar time)" type="datetime-local" defaultValue={initialTimes.end} required />
              <Group><Button color="var(--ayer-accent)" type="submit" loading={busy === "create"} disabled={!!busy}>Add Person</Button></Group>
            </Stack>
          </form>
        </SectionCard>
        <Stack>
          <SectionCard variant="detail" title="Find Person">
            <form onSubmit={find}>
              <Group align="end">
                <TextInput label="Person code" value={lookup} onChange={event => setLookup(event.currentTarget.value)}
                  required pattern="[A-Za-z0-9]{1,16}" maxLength={16} />
                <Button variant="default" type="submit" loading={busy === "find"} disabled={!!busy}>Find</Button>
              </Group>
            </form>
          </SectionCard>
          {person && <SectionCard variant="detail" title={person.name || person.code}>
            <Stack gap="sm">
              <Fields entries={[["Person code", person.code], ["HikCentral ID", person.id],
                ["Face photo", person.hasFace ? "On file" : "Pending"], ["Card", person.hasCard ? "Assigned" : "Unassigned"]]} />
              <FileInput label="Face photo" accept="image/jpeg,image/png" value={photo} onChange={setPhoto} clearable disabled={!!busy} />
              <Group>
                <Button color="var(--ayer-accent)" onClick={uploadFace} disabled={!!busy || !photo} loading={busy === "face"}>Upload face</Button>
                <Button variant="default" onClick={requestQr} disabled={!!busy || !person.hasCard} loading={busy === "qr"}>Get Person QR</Button>
              </Group>
              {!person.hasCard && <Text size="sm" c="dimmed">Assign a card in HikCentral to get a Person QR.</Text>}
              {qr && <Stack align="start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr.url} alt={"HikCentral Person QR for " + person.code} width={192} height={192} style={{ objectFit: "contain" }} />
                <Button component="a" variant="default" href={qr.url} download={"person-" + person.code + "." + qr.extension}>Download QR</Button>
              </Stack>}
            </Stack>
          </SectionCard>}
        </Stack>
      </SimpleGrid>
    </Stack>
  </VisitorDetailLayout>;
}
