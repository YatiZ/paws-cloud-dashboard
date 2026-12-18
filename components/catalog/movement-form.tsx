"use client";

import { useLanguage } from "@/components/language-provider";
import { useRef, useState, type FormEvent } from "react";
import type { Message } from "@/lib/i18n/messages";
import { FormDialog } from "@/components/ui/dialogs";
import { movementSchema, type MovementType, type ProductOption } from "@/lib/catalog/model";
import { useCatalogMutation } from "@/lib/catalog/queries";
import { control, ErrorMessage, Field, formActions, primary, secondary, validationErrors } from "./shared";

export const movementLabels = {
  IN: "Stock in",
  OUT: "Stock out",
  ADJUSTMENT: "Stock adjustment",
} as const satisfies Record<MovementType, Message>;

export function MovementForm({ type, products, onClose }: {
  type: MovementType; products: ProductOption[]; onClose: () => void;
}) {
  const { t } = useLanguage();
  const submitting = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useCatalogMutation(t("Stock movement recorded."), onClose);
  const adjusting = type === "ADJUSTMENT";
  const description = adjusting ? t("Set a positive counted balance. Use Stock out to clear all stock.")
    : t("Record a change to the product’s stock balance.");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = new FormData(event.currentTarget);
    const result = movementSchema.safeParse({
      ...Object.fromEntries(form),
      movement_type: type,
    });
    if (!result.success) {
      setErrors(validationErrors(result.error));
      return;
    }
    setErrors({});
    submitting.current = true;
    save.mutate({ action: "recordMovement", values: result.data }, {
      onSettled() { submitting.current = false; },
    });
  }

  return (
    <FormDialog title={t(movementLabels[type])}
      description={description}
      onClose={onClose} pending={save.isPending}>
      <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
        <Field label={t("Product")} error={errors.product_id}>
          <select className={control} name="product_id" defaultValue="" required aria-invalid={!!errors.product_id}>
            <option value="">{t("Choose a product")}</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>)}
          </select>
        </Field>
        <Field label={adjusting ? t("New stock balance") : t("Quantity")} error={errors.amount}>
          <input name="amount" className={control} inputMode="decimal" required aria-invalid={!!errors.amount} />
        </Field>
        <Field label={t("Reason")} error={errors.reason}>
          <input name="reason" className={control} required maxLength={300} aria-invalid={!!errors.reason}
            placeholder={adjusting ? t("Physical count") : type === "IN" ? t("Inventory received") : t("Damaged stock")} />
        </Field>
        <Field label={t("Notes")} error={errors.notes}>
          <textarea name="notes" className={control} rows={3} maxLength={2000} />
        </Field>
        {save.error && <ErrorMessage message={save.error.message} />}
        <div className={formActions}>
          <button type="button" className={secondary} disabled={save.isPending} onClick={onClose}>{t("Cancel")}</button>
          <button className={primary} disabled={save.isPending}>{save.isPending ? t("Recording…") : t("Record movement")}</button>
        </div>
      </form>
    </FormDialog>
  );
}
