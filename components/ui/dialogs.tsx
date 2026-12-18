"use client";

import { useLanguage } from "@/components/language-provider";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";

const overlay = "fixed inset-0 z-[60] bg-slate-950/45";
const panel = "fixed left-1/2 top-1/2 z-[61] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-xl sm:p-6";
const titleStyle = "pr-8 text-lg font-semibold text-slate-900";
const descriptionStyle = "mt-1 text-sm text-slate-600";

type DialogProps = {
  title: string; description: string; children: ReactNode; pending?: boolean; onClose: () => void;
};

function useDialogFocus() {
  const trigger = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus() {
      if (document.activeElement instanceof HTMLElement) trigger.current = document.activeElement;
    },
    onCloseAutoFocus(event: Event) {
      if (trigger.current?.isConnected) {
        event.preventDefault();
        trigger.current.focus();
      }
    },
  };
}

export function FormDialog({ title, description, children, pending, onClose }: DialogProps) {
  const { t } = useLanguage();
  const focus = useDialogFocus();
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content {...focus} className={`${panel} max-w-xl`}>
          <Dialog.Title className={titleStyle}>{title}</Dialog.Title>
          <Dialog.Description className={descriptionStyle}>{description}</Dialog.Description>
          <Dialog.Close aria-label={t("Close dialog")} disabled={pending} className="absolute right-4 top-4 rounded-lg p-2 text-slate-500 hover:bg-stone-100 disabled:opacity-40">
            <X size={18} />
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmationDialog({ title, description, children, pending, onClose }: DialogProps) {
  const focus = useDialogFocus();
  return (
    <AlertDialog.Root open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content {...focus} className={`${panel} max-w-md`}>
          <AlertDialog.Title className={titleStyle}>{title}</AlertDialog.Title>
          <AlertDialog.Description className={descriptionStyle}>{description}</AlertDialog.Description>
          {children}
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export const ConfirmationCancel = AlertDialog.Cancel;
