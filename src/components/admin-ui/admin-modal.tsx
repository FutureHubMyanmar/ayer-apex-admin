"use client";

import { Modal, type ModalProps } from "@mantine/core";
import type { ReactNode } from "react";
import styles from "./admin-modal.module.css";

type AdminModalProps = {
  opened: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  closeLabel?: string;
  closeDisabled?: boolean;
  lang?: string;
  size?: ModalProps["size"];
  yOffset?: ModalProps["yOffset"];
  onExitTransitionEnd?: () => void;
  children: ReactNode;
};

/** Shared Mantine modal shell for the admin design system. */
export function AdminModal({ opened, onClose, title, subtitle, closeLabel = "Close modal", closeDisabled = false, lang = "en", size = 480, yOffset, onExitTransitionEnd, children }: AdminModalProps) {
  return <Modal
    opened={opened}
    onClose={onClose}
    onExitTransitionEnd={onExitTransitionEnd}
    title={<><span className={styles.titleText}>{title}</span>{subtitle && <span className={styles.subtitle}>{subtitle}</span>}</>}
    closeButtonProps={{ "aria-label": closeLabel, disabled: closeDisabled }}
    closeOnEscape={!closeDisabled}
    closeOnClickOutside={!closeDisabled}
    classNames={{ content: styles.content, header: styles.header, title: styles.title, close: styles.close, body: styles.body }}
    size={size}
    yOffset={yOffset}
    radius={16}
    padding={0}
    lang={lang}
    centered
  >
    {children}
  </Modal>;
}

/** Optional action area; callers supply their own buttons and submit behavior. */
export function AdminModalFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={[styles.footer, className].filter(Boolean).join(" ")}>{children}</div>;
}
