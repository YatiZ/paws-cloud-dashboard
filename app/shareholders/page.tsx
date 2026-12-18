"use client";

import { useLanguage } from "@/components/language-provider";
import { Users, Wallet } from "lucide-react";
import { card, Empty, ErrorMessage, Heading, Skeleton, Table } from "@/components/catalog/shared";
import { StatCard } from "@/components/stat-card";

import { useCatalog } from "@/lib/catalog/queries";

export default function ShareholdersPage() {
  const { t, money, units, percent } = useLanguage();
  const query = useCatalog({ view: "shareholders" });
  const rows = query.data ?? [];
  const totalInvestment = rows.reduce((total, shareholder) => total + shareholder.initial_investment, 0);
  const totalResponsibility = rows.reduce((total, shareholder) => total + shareholder.responsibility_units, 0);

  return (
    <div className="space-y-6">
      <Heading title={t("Business investment")} description={t("Shareholder investment and profit and loss allocations.")} />
      {query.error && <ErrorMessage message={query.error.message} retry={() => query.refetch()} />}
      {query.data && rows.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard title={t("Total investment")} value={money(totalInvestment)} note={t("Recorded initial investment")} icon={Wallet} />
          <StatCard title={t("Shareholders")} value={units(rows.length)} note={t("{count} responsibility units", { count: units(totalResponsibility) })} icon={Users} />
        </div>
      )}
      <section className={card}>
        {query.isPending && <Skeleton />}
        {query.data && (rows.length ? (
          <Table name={t("Shareholder investments")} headers={[t("Shareholder"), t("Investment"), t("Investment share"), t("Responsibility units"), t("Responsibility share"), t("Profit share"), t("Loss share")]}>
            {rows.map((shareholder) => (
              <tr key={shareholder.id} className="tabular-nums">
                <td className="font-semibold">{shareholder.name}</td>
                <td>{money(shareholder.initial_investment)}</td>
                <td>{percent(shareholder.ownership_percentage)}</td>
                <td>{units(shareholder.responsibility_units)}</td>
                <td>{totalResponsibility ? percent(shareholder.responsibility_units * 100 / totalResponsibility) : "—"}</td>
                <td>{percent(shareholder.profit_sharing_percentage)}</td>
                <td>{percent(shareholder.loss_sharing_percentage)}</td>
              </tr>
            ))}
          </Table>
        ) : <Empty title={t("No shareholder investments recorded")} />)}
      </section>
    </div>
  );
}
