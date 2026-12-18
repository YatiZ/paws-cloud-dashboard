"use client";

import { useLanguage } from "@/components/language-provider";
import { ConfirmationCancel, ConfirmationDialog } from "@/components/ui/dialogs";
import { useCatalogMutation } from "@/lib/catalog/queries";
import { danger, ErrorMessage, formActions, primary, secondary } from "./shared";

export function StatusDialog({ target, record, onClose }: {
  target: "product" | "category";
  record: { id: string; name: string; is_active: boolean };
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const archiving = record.is_active;
  const verb = archiving ? t("Archive") : t("Restore");
  const success = target === "product"
    ? t(archiving ? "Product archived." : "Product restored.")
    : t(archiving ? "Category archived." : "Category restored.");
  const save = useCatalogMutation(success, onClose);
  const archiveDescription = target === "product"
    ? t("Past orders and stock movements will retain this product. Restore it to record new movements.")
    : t("Products already assigned to this category will keep their assignment.");

  return (
    <ConfirmationDialog title={t(archiving ? "Archive {name}?" : "Restore {name}?", { name: record.name })}
      description={archiving ? archiveDescription : t(target === "product" ? "This product will be active again." : "This category will be active again.")}
      pending={save.isPending} onClose={onClose}>
      {save.error && <div className="mt-4"><ErrorMessage message={save.error.message} /></div>}
      <div className={formActions}>
        <ConfirmationCancel className={secondary} disabled={save.isPending}>{t("Cancel")}</ConfirmationCancel>
        <button type="button" className={archiving ? danger : primary} disabled={save.isPending}
          onClick={() => save.mutate({ action: target === "product" ? "productStatus" : "categoryStatus", id: record.id, is_active: !archiving })}>
          {save.isPending ? t("Saving…") : verb}
        </button>
      </div>
    </ConfirmationDialog>
  );
}
