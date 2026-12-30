"use client";

import { Alert, Button, NumberInput, Stack } from "@mantine/core";
import { IconCheck, IconX } from "@tabler/icons-react";
import { AdminModal, AdminModalFooter } from "@/components/admin-ui/admin-modal";
import styles from "./resident-form-modal.module.css";

type Props = {
  title: string;
  subtitle?: string;
  label: string;
  description?: string;
  value: number | string;
  onChange: (value: number | string) => void;
  onClose: () => void;
  onSave: () => void;
  pending: boolean;
  error?: string;
  children?: React.ReactNode;
  allowRemove?: boolean;
  saveLabel: string;
};

export function BookingAmountModal({ title, subtitle, label, description, value, onChange, onClose,
  onSave, pending, error, allowRemove, saveLabel, children }: Props) {
  const removing = allowRemove && value === "";
  const valid = typeof value === "number" || removing;
  return <AdminModal opened={!!subtitle} onClose={onClose} closeDisabled={pending} title={title} subtitle={subtitle}>
    <form className={styles.visitorForm} onSubmit={event => {
      event.preventDefault();
      if (valid && !pending) onSave();
    }}>
      <Stack p="lg" gap="sm">
        <NumberInput data-autofocus label={label} description={description} required={!allowRemove}
          value={value} onChange={onChange} min={0} max={999999999999.99} allowNegative={false}
          decimalScale={2} thousandSeparator="," hideControls disabled={pending} />
        {children}
        {error && <Alert color="red">{error}</Alert>}
      </Stack>
      <AdminModalFooter>
        <Button type="button" variant="default" radius="md" leftSection={<IconX size={16} />}
          onClick={onClose} disabled={pending}>Cancel</Button>
        <Button type="submit" radius="md" leftSection={<IconCheck size={16} />} loading={pending}
          variant="gradient" gradient={{ from: "apex.4", to: "apex.6", deg: 90 }} disabled={!valid}>
          {removing ? "Remove price" : saveLabel}
        </Button>
      </AdminModalFooter>
    </form>
  </AdminModal>;
}
