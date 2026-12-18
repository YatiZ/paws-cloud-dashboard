"use client";

import { useLanguage } from "@/components/language-provider";
import { useState, type FormEvent } from "react";
import { FormDialog } from "@/components/ui/dialogs";
import { productSchema, type Category, type Product } from "@/lib/catalog/model";
import { useCatalogMutation } from "@/lib/catalog/queries";
import { control, ErrorMessage, Field, formActions, primary, secondary, validationErrors } from "./shared";

export function ProductForm({ product, categories, onClose }: {
  product?: Product;
  categories: Category[];
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useCatalogMutation(product ? t("Product updated.") : t("Product added."), onClose);
  const availableCategories = categories.filter((category) => category.is_active || category.id === product?.category_id);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = productSchema.safeParse({
      ...Object.fromEntries(form),
      category_id: form.get("category_id") || null,
    });
    if (!result.success) {
      setErrors(validationErrors(result.error));
      return;
    }
    setErrors({});
    save.mutate({ action: "saveProduct", id: product?.id, values: result.data });
  }

  return (
    <FormDialog title={product ? t("Edit product") : t("Add product")}
      description={product ? t("Update the catalog information for {name}.", { name: product.name }) : t("New products start with zero stock.")}
      pending={save.isPending} onClose={onClose}>
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Product name")} error={errors.name}>
            <input className={control} name="name" defaultValue={product?.name} required maxLength={160} aria-invalid={!!errors.name} />
          </Field>
          <Field label="SKU" error={errors.sku}>
            <input className={control} name="sku" defaultValue={product?.sku} required maxLength={100} aria-invalid={!!errors.sku} />
          </Field>
          <Field label={t("Category")} error={errors.category_id}>
            <select className={control} name="category_id" defaultValue={product?.category_id ?? ""}>
              <option value="">{t("Uncategorized")}</option>
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}{category.is_active ? "" : ` (${t("Archived")})`}</option>
              ))}
            </select>
          </Field>
          <Field label={t("Brand")} error={errors.brand}>
            <input className={control} name="brand" defaultValue={product?.brand ?? ""} maxLength={120} />
          </Field>
          <Field label={t("Unit")} error={errors.unit}>
            <input className={control} name="unit" defaultValue={product?.unit ?? "pcs"} required maxLength={40} aria-invalid={!!errors.unit} />
          </Field>
          <Field label={t("Minimum stock")} error={errors.minimum_stock}>
            <input className={control} name="minimum_stock" inputMode="decimal" defaultValue={product?.minimum_stock ?? 0} required aria-invalid={!!errors.minimum_stock} />
          </Field>
          <Field label={t("Unit cost (Ks)")} error={errors.cost_price}>
            <input className={control} name="cost_price" inputMode="decimal" defaultValue={product?.cost_price ?? 0} required aria-invalid={!!errors.cost_price} />
          </Field>
          <Field label={t("Selling price (Ks)")} error={errors.selling_price}>
            <input className={control} name="selling_price" inputMode="decimal" defaultValue={product?.selling_price ?? 0} required aria-invalid={!!errors.selling_price} />
          </Field>
        </div>
        <Field label={t("Image URL")} error={errors.image_url}>
          <input className={control} name="image_url" type="url" defaultValue={product?.image_url ?? ""} placeholder="https://" maxLength={2048} aria-invalid={!!errors.image_url} />
        </Field>
        <Field label={t("Description")} error={errors.description}>
          <textarea className={control} name="description" rows={3} maxLength={2000} defaultValue={product?.description ?? ""} />
        </Field>
        {save.error && <ErrorMessage message={save.error.message} />}
        <div className={formActions}>
          <button type="button" className={secondary} disabled={save.isPending} onClick={onClose}>{t("Cancel")}</button>
          <button className={primary} disabled={save.isPending}>{save.isPending ? t("Saving…") : product ? t("Save changes") : t("Add product")}</button>
        </div>
      </form>
    </FormDialog>
  );
}
