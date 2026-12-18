"use client";

import { useLanguage } from "@/components/language-provider";
import { Badge, card, Empty, ErrorMessage, Heading, Skeleton, Table } from "@/components/catalog/shared";
import { useCatalog } from "@/lib/catalog/queries";

export default function ExpensesPage() {
  const { t, money, units } = useLanguage();
  const packaging = useCatalog({ view: "packaging" });

  return (
    <div className="space-y-6">
      <Heading title={t("Expenses")} />
      <section className={card} aria-labelledby="supplies-heading">
        <header className="border-b border-stone-100 px-4 py-4">
          <h2 className="font-semibold text-slate-900" id="supplies-heading">{t("Packaging and supplies")}</h2>
          <p className="mt-1 text-sm text-slate-600">{t("Supplies on hand and their unit costs.")}</p>
        </header>
        {packaging.error && <ErrorMessage message={packaging.error.message} retry={() => packaging.refetch()} />}
        {packaging.isPending && <Skeleton />}
        {packaging.data && (packaging.data.length ? (
          <Table name={t("Packaging and supplies")} headers={[t("Supply"), t("Unit cost"), t("In stock"), t("Status")]}>
            {packaging.data.map((material) => (
              <tr key={material.id} className="tabular-nums">
                <td className="font-semibold">{material.name}</td>
                <td>{money(material.unit_cost)}</td>
                <td>{units(material.current_stock)}</td>
                <td><Badge tone={material.is_active ? "green" : "neutral"}>{material.is_active ? t("Active") : t("Inactive")}</Badge></td>
              </tr>
            ))}
          </Table>
        ) : <Empty title={t("No packaging or supplies recorded")} />)}
      </section>
    </div>
  );
}
