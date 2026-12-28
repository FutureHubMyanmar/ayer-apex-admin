"use client";

import { cancelButtonProps, createButtonProps, saveButtonProps } from "@/components/crud/form-action-props";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Group, Modal, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";

const initial = { chargingNo: "", resident: "Yes", vehicleNo: "", chargerNo: "", startTime: "", endTime: "", energy: "", amount: "", paymentMethod: "AYA Pay", status: "Completed" };
type Bill = { id: string; chargingNo: string; resident: boolean; vehicleNo: string; chargerNo: string; startTime: string; endTime: string | null; energy: number; amount: number; paymentMethod: string | null; status: string };

export function CreateEvChargingModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return <Modal opened={opened} onClose={onClose} title="Add EV Charging Bill" size="lg" centered>
    {opened && <EvChargingForm onClose={onClose} />}
  </Modal>;
}

export function EditEvChargingModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, isFetching, isError } = useQuery({
    queryKey: ["ev-charging", id], queryFn: () => api<Bill>(`/api/ev-charging/${encodeURIComponent(id!)}`),
    enabled: !!id, staleTime: 0, refetchOnMount: "always",
  });
  return <Modal opened={!!id} onClose={onClose} title="Edit EV Charging Bill" size="lg" centered>
    {isFetching ? <Text c="dimmed">Loading record...</Text> : isError || !data ? <Text c="red">Could not load this record. Please close and try again.</Text> : <EvChargingForm key={data.id} bill={data} onClose={onClose} />}
  </Modal>;
}

export function EvChargingForm({ bill, onClose }: { bill?: Bill; onClose: () => void }) {
  const [values, setValues] = useState(() => bill ? {
    chargingNo: bill.chargingNo, resident: bill.resident ? "Yes" : "No", vehicleNo: bill.vehicleNo, chargerNo: bill.chargerNo,
    startTime: appDayjs(bill.startTime).format("YYYY-MM-DDTHH:mm:ss.SSS"), endTime: bill.endTime ? appDayjs(bill.endTime).format("YYYY-MM-DDTHH:mm:ss.SSS") : "",
    energy: String(bill.energy), amount: String(bill.amount), paymentMethod: bill.paymentMethod ?? "", status: bill.status,
  } : initial);
  const [formError, setFormError] = useState("");
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(bill ? `/api/ev-charging/${encodeURIComponent(bill.id)}` : "/api/ev-charging", { method: bill ? "PATCH" : "POST", json: body }),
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
    mutation.mutate({ ...values, resident: values.resident === "Yes", startTime: start.toISOString(), endTime: end?.toISOString() ?? null, energy: Number(values.energy), amount: Number(values.amount), paymentMethod: values.paymentMethod || null });
  };

  return <form onSubmit={submit}><Stack>
      {(formError || mutation.error) && <Alert color="red">{formError || (mutation.error instanceof Error ? mutation.error.message : "Could not save the record.")}</Alert>}
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <TextInput label="Charging No." placeholder="Charging No." value={values.chargingNo} onChange={(e) => set("chargingNo", e.currentTarget.value)} required maxLength={100} />
        <Select label="Resident" placeholder="Resident" data={["Yes", "No"]} value={values.resident} onChange={(v) => set("resident", v ?? "Yes")} allowDeselect={false} required />
        <TextInput label="Vehicle No." placeholder="Vehicle No." value={values.vehicleNo} onChange={(e) => set("vehicleNo", e.currentTarget.value)} required maxLength={100} />
        <TextInput label="Charger No." placeholder="Charger No." value={values.chargerNo} onChange={(e) => set("chargerNo", e.currentTarget.value)} required maxLength={100} />
        <TextInput label="Start Time (MMT)" placeholder="Start Time (MMT)" type="datetime-local" step="0.001" value={values.startTime} onChange={(e) => set("startTime", e.currentTarget.value)} required />
        <TextInput label="End Time (MMT)" placeholder="End Time (MMT)" type="datetime-local" step="0.001" value={values.endTime} onChange={(e) => set("endTime", e.currentTarget.value)} />
        <TextInput label="Energy Used (kWh)" placeholder="Energy Used (kWh)" type="number" min={0} max={99999999999.999} step="0.001" value={values.energy} onChange={(e) => set("energy", e.currentTarget.value)} required />
        <TextInput label="Amount (MMK)" placeholder="Amount (MMK)" type="number" min={0} max={999999999999.99} step="0.01" value={values.amount} onChange={(e) => set("amount", e.currentTarget.value)} required />
        <Select label="Payment Method" placeholder="Not recorded" data={["AYA Pay", "Cash", "Banking"]} value={values.paymentMethod || null} onChange={(v) => set("paymentMethod", v ?? "")} clearable />
        <Select label="Status" placeholder="Status" data={["Charging", "Completed", "Cancelled"]} value={values.status} onChange={(v) => set("status", v ?? "Completed")} allowDeselect={false} required />
      </SimpleGrid>
      <Group justify="flex-end" mt="md">
        <Button {...cancelButtonProps} type="button" onClick={close} disabled={mutation.isPending}>Cancel</Button>
        <Button data-page-action="create" {...(bill ? saveButtonProps : createButtonProps)} color="apex" type="submit" loading={mutation.isPending}>
          {bill ? "Save Changes" : "Create"}
        </Button>
      </Group>
    </Stack></form>;
}
