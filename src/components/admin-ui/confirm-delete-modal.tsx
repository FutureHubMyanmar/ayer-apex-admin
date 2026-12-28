"use client";

import { Button } from "@mantine/core";
import { IconAlertTriangle, IconTrash } from "@tabler/icons-react";
import { AdminModal, AdminModalFooter } from "./admin-modal";
import styles from "./confirm-delete-modal.module.css";

export type ConfirmDeleteModalProps = {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  subtitle?: string;
  message: string;
  warning: string;
  children?: React.ReactNode;
  confirmDisabled?: boolean;
  recordCode?: string;
  recordName?: string;
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  lang?: string;
  loading?: boolean;
  onExitTransitionEnd?: () => void;
};

/** Reusable confirmation; the caller owns deletion and handles any errors. */
export function ConfirmDeleteModal({
  opened, onClose, onConfirm, title, subtitle, message, warning, recordCode, recordName,
  confirmLabel, cancelLabel, closeLabel, lang = "en", loading = false, onExitTransitionEnd, children, confirmDisabled,
}: ConfirmDeleteModalProps) {
  return <AdminModal opened={opened} onClose={onClose} title={title} subtitle={subtitle} closeLabel={closeLabel}
    closeDisabled={loading} lang={lang} onExitTransitionEnd={onExitTransitionEnd}>
    {(recordCode || recordName) && <div className={styles.context}>
      {recordCode && <span className={styles.code}>{recordCode}</span>}
      {recordName && <span className={styles.name}>{recordName}</span>}
    </div>}
    <div className={styles.body}>
      <p className={styles.prompt}>{message}</p>
      <div className={styles.warning}><IconAlertTriangle size={16} aria-hidden="true" /><p>{warning}</p></div>
      {children}
    </div>
    <AdminModalFooter className={styles.footer}>
      <Button type="button" variant="default" className={styles.cancel} onClick={onClose} disabled={loading}>{cancelLabel}</Button>
      <Button data-page-action="delete" type="button" className={styles.confirm} leftSection={<IconTrash size={18} />} disabled={confirmDisabled} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
    </AdminModalFooter>
  </AdminModal>;
}
