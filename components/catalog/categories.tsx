"use client";

import { useLanguage } from "@/components/language-provider";
import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { FormDialog } from "@/components/ui/dialogs";
import { categorySchema, type Category } from "@/lib/catalog/model";
import { useCatalog, useCatalogMutation } from "@/lib/catalog/queries";
import {
  Badge, card, control, Empty, ErrorMessage, Field, formActions, Heading,
  primary, secondary, Skeleton, Table, validationErrors,
} from "./shared";
import { StatusDialog } from "./status-dialog";

function CategoryForm({ category, onClose }: { category?: Category; onClose: () => void }) {
  const { t } = useLanguage();
  const [error, setError] = useState("");
  const save = useCatalogMutation(category ? t("Category updated.") : t("Category added."), onClose);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = categorySchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!result.success) {
      setError(validationErrors(result.error).name);
      return;
    }
    setError("");
    save.mutate({ action: "saveCategory", id: category?.id, values: result.data });
  }

  return (
    <FormDialog title={category ? t("Edit category") : t("Add category")}
      description={category ? t("Update the name of {name}.", { name: category.name }) : t("Name the category so it can be selected on products.")}
      onClose={onClose} pending={save.isPending}>
      <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
        <Field label={t("Category name")} error={error}>
          <input name="name" className={control} required maxLength={100} defaultValue={category?.name} aria-invalid={!!error} />
        </Field>
        {save.error && <ErrorMessage message={save.error.message} />}
        <div className={formActions}>
          <button type="button" className={secondary} disabled={save.isPending} onClick={onClose}>{t("Cancel")}</button>
          <button className={primary} disabled={save.isPending}>{save.isPending ? t("Saving…") : category ? t("Save changes") : t("Add category")}</button>
        </div>
      </form>
    </FormDialog>
  );
}

type CategoryDialog = { type: "form"; category?: Category } | { type: "status"; category: Category };

export function Categories() {
  const { t, displayDate } = useLanguage();
  const categories = useCatalog({ view: "categories" });
  const [dialog, setDialog] = useState<CategoryDialog | null>(null);

  return (
    <div className="space-y-6">
      <Heading title={t("Categories")} description={t("Organize products and manage the categories available in the catalog.")}
        actions={categories.data && <button className={primary} onClick={() => setDialog({ type: "form" })}><Plus size={17} /> {t("Add category")}</button>}
      />
      {categories.isError && !categories.data && <ErrorMessage message={categories.error.message} retry={() => categories.refetch()} />}
      {categories.isPending && <section className={card}><Skeleton /></section>}
      {categories.data && (
        <section className={card}>
          {categories.error && <ErrorMessage message={categories.error.message} retry={() => categories.refetch()} />}
          {categories.data.length ? (
            <Table name={t("Categories")} headers={[t("Category"), t("Status"), t("Created"), t("Actions")]}>
              {categories.data.map((category) => (
                <tr key={category.id}>
                  <td className="font-semibold">{category.name}</td>
                  <td><Badge tone={category.is_active ? "green" : "neutral"}>{category.is_active ? t("Active") : t("Archived")}</Badge></td>
                  <td>{displayDate(category.created_at)}</td>
                  <td>
                    <div className="flex gap-2">
                      <button className={secondary} aria-label={t("Edit {name}", { name: category.name })} onClick={() => setDialog({ type: "form", category })}><Pencil size={15} /> {t("Edit")}</button>
                      <button className={secondary} aria-label={t(category.is_active ? "Archive {name}" : "Restore {name}", { name: category.name })}
                        onClick={() => setDialog({ type: "status", category })}>
                        {category.is_active ? <Archive size={15} /> : <RotateCcw size={15} />}{category.is_active ? t("Archive") : t("Restore")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          ) : <Empty title={t("No categories yet")} description={t("Add a category to organize products.")} />}
        </section>
      )}
      {dialog?.type === "form" && <CategoryForm category={dialog.category} onClose={() => setDialog(null)} />}
      {dialog?.type === "status" && <StatusDialog target="category" record={dialog.category} onClose={() => setDialog(null)} />}
    </div>
  );
}
