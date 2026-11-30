"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Group, Modal, Select, SimpleGrid, Stack, TextInput } from "@mantine/core";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";

const initial = { chargingNo: "", resident: "Yes", vehicleNo: "", chargerNo: "", startTime: "", endTime: "", energy: "", amount: "", paymentMethod: "AYA Pay", status: "Completed" };

export function CreateEvChargingModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const [values, setValues] = useState(initial);
  const [formError, setFormError] = useState("");
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api("/api/ev-charging", { method: "POST", json: body }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["ev-charging"] });
      setValues(initial);
      setFormError("");
      onClose();
    },
  });
  const set = (key: keyof typeof initial, value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  const close = () => { if (!mutation.isPending) { setValues(initial); setFormError(""); mutation.reset(); onClose(); } };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const start = appDayjs(values.startTime);
    const end = values.endTime ? appDayjs(values.endTime) : null;
    if (!start.isValid() || (end && !end.isValid())) { setFormError("Enter valid charging times."); return; }
    if (end && end.isBefore(start)) { setFormError("End time must be after start time."); return; }
    setFormError("");
    mutation.mutate({ ...values, resident: values.resident === "Yes", startTime: start.toISOString(), endTime: end?.toISOString() ?? null, energy: Number(values.energy), amount: Number(values.amount) });
  };

  return <Modal opened={opened} onClose={close} title="Add EV Charging Bill" size="lg" centered closeOnClickOutside={!mutation.isPending} closeOnEscape={!mutation.isPending}>
    <form onSubmit={submit}><Stack>
      {(formError || mutation.error) && <Alert color="red">{formError || (mutation.error instanceof Error ? mutation.error.message : "Could not create the record.")}</Alert>}
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <TextInput label="Charging No." value={values.chargingNo} onChange={(e) => set("chargingNo", e.currentTarget.value)} required maxLength={100} />
        <Select label="Resident" data={["Yes", "No"]} value={values.resident} onChange={(v) => set("resident", v ?? "Yes")} allowDeselect={false} required />
        <TextInput label="Vehicle No." value={values.vehicleNo} onChange={(e) => set("vehicleNo", e.currentTarget.value)} required maxLength={100} />
        <TextInput label="Charger No." value={values.chargerNo} onChange={(e) => set("chargerNo", e.currentTarget.value)} required maxLength={100} />
        <TextInput label="Start Time (MMT)" type="datetime-local" value={values.startTime} onChange={(e) => set("startTime", e.currentTarget.value)} required />
        <TextInput label="End Time (MMT)" type="datetime-local" value={values.endTime} onChange={(e) => set("endTime", e.currentTarget.value)} />
        <TextInput label="Energy Used (kWh)" type="number" min={0} max={99999999999.999} step="0.001" value={values.energy} onChange={(e) => set("energy", e.currentTarget.value)} required />
        <TextInput label="Amount (MMK)" type="number" min={0} max={999999999999.99} step="0.01" value={values.amount} onChange={(e) => set("amount", e.currentTarget.value)} required />
        <Select label="Payment Method" placeholder="Select payment method" data={["AYA Pay", "Cash", "Banking"]} value={values.paymentMethod || null} onChange={(v) => set("paymentMethod", v ?? "AYA Pay")} allowDeselect={false} required />
        <Select label="Status" data={["Charging", "Completed", "Cancelled"]} value={values.status} onChange={(v) => set("status", v ?? "Completed")} allowDeselect={false} required />
      </SimpleGrid>
      <Group justify="flex-end" mt="md"><Button variant="default" onClick={close} disabled={mutation.isPending}>Cancel</Button><Button type="submit" color="#014F86" loading={mutation.isPending}>Save</Button></Group>
    </Stack></form>
  </Modal>;
}
