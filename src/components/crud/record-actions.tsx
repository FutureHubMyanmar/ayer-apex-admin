"use client";

import { cancelButtonProps } from "@/components/crud/form-action-props";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Group, Menu, Popover, Stack, Text, type ButtonProps } from "@mantine/core";
import { DatePicker } from "@mantine/dates";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useQueryClient } from "@tanstack/react-query";
import { IconMail, IconMessage, IconPhone } from "@tabler/icons-react";
import { api } from "@/lib/client/api";

type ActOptions = {
  /** Asks before changing (for destructive or final steps) */
  confirm?: string;
  /** Toast shown on success */
  success?: string;
  /** Where to go afterwards (e.g. back to the list after deleting) */
  redirect?: string;
};

/**
 * Actions for the buttons on a record's detail page: change fields (usually the status)
 * or delete the record, with an optional confirm dialog and a toast.
 *
 *   const { update, remove, busy } = useRecordActions("maintenance-requests", id);
 *   <Button loading={busy === "Completed"} onClick={() => update({ status: "Completed" })}>
 */
export function useRecordActions(resource: string, id: string) {
  const qc = useQueryClient();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<unknown>, opts: ActOptions) => {
    const go = async () => {
      setBusy(key);
      try {
        await fn();
        await qc.invalidateQueries();
        notifications.show({ color: "green", title: "Done", message: opts.success ?? "Saved" });
        if (opts.redirect) router.push(opts.redirect);
      } catch (e) {
        notifications.show({ color: "red", title: "Error", message: (e as Error).message });
      } finally {
        setBusy(null);
      }
    };
    if (!opts.confirm) return go();
    modals.openConfirmModal({
      cancelProps: cancelButtonProps,
      title: "Please confirm",
      centered: true,
      children: <Text size="sm">{opts.confirm}</Text>,
      labels: { confirm: "Yes, continue", cancel: "Cancel" },
      onConfirm: go,
    });
  };

  const base = `/api/resources/${resource}/${id}`;
  return {
    busy,
    /** PATCH some fields; the busy key is the new status (or "update") */
    update: (values: Record<string, unknown>, opts: ActOptions = {}) =>
      run(String(values.status ?? "update"), () => api(base, { method: "PATCH", json: values }), {
        success: values.status ? `Status changed to ${values.status}` : undefined,
        ...opts,
      }),
    remove: (opts: ActOptions = {}) => run("delete", () => api(base, { method: "DELETE" }), { success: "Deleted", ...opts }),
  };
}

/** "Contact" button: call, SMS or email the person straight from the page. */
export function ContactButton({ phone, email, children = "Contact", ...props }: ButtonProps & { phone?: string | null; email?: string | null; children?: React.ReactNode }) {
  const tel = phone && phone !== "-" ? phone.replace(/[^\d+]/g, "") : null;
  const mail = email && email !== "-" ? email : null;
  if (!tel && !mail) {
    return (
      <Button {...props} disabled>
        No contact details
      </Button>
    );
  }
  return (
    <Menu position="bottom" withinPortal>
      <Menu.Target>
        <Button {...props}>{children}</Button>
      </Menu.Target>
      <Menu.Dropdown>
        {tel && (
          <Menu.Item component="a" href={`tel:${tel}`} leftSection={<IconPhone size={14} />}>
            Call {phone}
          </Menu.Item>
        )}
        {tel && (
          <Menu.Item component="a" href={`sms:${tel}`} leftSection={<IconMessage size={14} />}>
            Send SMS
          </Menu.Item>
        )}
        {mail && (
          <Menu.Item component="a" href={`mailto:${mail}`} leftSection={<IconMail size={14} />}>
            Email {mail}
          </Menu.Item>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}

/** Button that opens a calendar; picking a date and pressing Save calls onPick (e.g. reschedule). */
export function DatePickButton({
  onPick,
  initial,
  minDate,
  children,
  ...props
}: ButtonProps & { onPick: (date: Date) => void; initial?: Date | null; minDate?: Date; children: React.ReactNode }) {
  const [opened, setOpened] = useState(false);
  const [value, setValue] = useState<Date | null>(initial ?? null);
  return (
    <Popover opened={opened} onChange={setOpened} position="bottom" withinPortal trapFocus>
      <Popover.Target>
        <Button {...props} onClick={() => setOpened((o) => !o)}>
          {children}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <DatePicker value={value} onChange={(v) => setValue(v ? new Date(v as unknown as string) : null)} minDate={minDate} />
          <Group justify="flex-end" gap="xs">
            <Button {...cancelButtonProps} type="button" size="xs" onClick={() => setOpened(false)}>Cancel</Button>
            <Button size="xs" color="#014F86" disabled={!value} onClick={() => { if (value) onPick(value); setOpened(false); }}>Save</Button>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
