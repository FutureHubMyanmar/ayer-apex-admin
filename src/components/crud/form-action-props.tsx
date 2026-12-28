import type { ButtonProps } from "@mantine/core";
import { IconCheck, IconPlus, IconX } from "@tabler/icons-react";

export const cancelButtonProps = {
  variant: "default",
  radius: "md",
  leftSection: <IconX size={16} aria-hidden="true" />,
} satisfies ButtonProps;

export const createButtonProps = {
  color: "var(--ayer-accent)",
  radius: "md",
  leftSection: <IconPlus size={16} aria-hidden="true" />,
} satisfies ButtonProps;

export const saveButtonProps = {
  ...createButtonProps,
  leftSection: <IconCheck size={16} aria-hidden="true" />,
} satisfies ButtonProps;
