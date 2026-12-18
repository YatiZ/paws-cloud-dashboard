"use client";

import { useLanguage } from "@/components/language-provider";
import { Boxes, CircleAlert, Package, Wallet } from "lucide-react";
import Link from "next/link";
import { card, ErrorMessage, Heading, secondary, Skeleton } from "@/components/catalog/shared";
import { StatCard } from "@/components/stat-card";

import { useCatalog } from "@/lib/catalog/queries";

export default function DashboardPage() {
  const { t, money, units } = useLanguage();
  const stock = useCatalog({ view: "stock", page: 1 });
  const shareholders = useCatalog({ view: "shareholders" });
  const summary = stock.data?.summary;
  const investment = shareholders.data?.reduce((total, shareholder) => total + shareholder.initial_investment, 0);

  return (
    <div className="space-y-6">
      <Heading title={t("Business overview")} actions={<>
        <Link className={secondary} href="/inventory">{t("Inventory")}</Link>
        <Link className={secondary} href="/shareholders">{t("Business investment")}</Link>
      </>} />
      {stock.error && <ErrorMessage message={stock.error.message} retry={() => stock.refetch()} />}
      {shareholders.error && <ErrorMessage message={shareholders.error.message} retry={() => shareholders.refetch()} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {shareholders.isPending && <div className={card}><Skeleton rows={2} /></div>}
        {investment !== undefined && <StatCard title={t("Business investment")} value={money(investment)}
          note={t("{count} shareholders", { count: units(shareholders.data?.length ?? 0) })} icon={Wallet} />}
        {stock.isPending && <div className={card}><Skeleton rows={2} /></div>}
        {summary && <>
          <StatCard title={t("Products")} value={units(summary.total_products)} note={t("Catalog records")} icon={Package} />
          <StatCard title={t("Inventory value")} value={money(summary.inventory_value)} note={t("Current stock at unit cost")} icon={Boxes} />
          <StatCard title={t("Stock alerts")} value={units(summary.low_stock_products + summary.out_of_stock_products)}
            note={t("{low} low · {out} out of stock", { low: units(summary.low_stock_products), out: units(summary.out_of_stock_products) })} icon={CircleAlert} />
        </>}
      </div>
    </div>
  );
}
