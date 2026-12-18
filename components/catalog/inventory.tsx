"use client";

import { useLanguage } from "@/components/language-provider";
import { ArrowDownToLine, ArrowUpFromLine, Boxes, CircleAlert, Package, PackageX, SlidersHorizontal, Wallet } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatCard } from "@/components/stat-card";
import { type MovementType, type ProductOption, type Summary } from "@/lib/catalog/model";
import { useCatalog } from "@/lib/catalog/queries";
import { MovementForm, movementLabels } from "./movement-form";
import {
  Badge, card, control, Empty, ErrorMessage, Field, Heading, Pagination,
  primary, secondary, Skeleton, StockBadge, Table, textLink,
} from "./shared";

function InventorySummary({ summary }: { summary: Summary }) {
  const { t, units, money } = useLanguage();
  return (
    <section aria-label={t("Inventory summary")} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      <StatCard title={t("Total products")} value={units(summary.total_products)} note={t("Catalog records")} icon={Package} />
      <StatCard title={t("Total stock units")} value={units(summary.total_stock_units)} note={t("Recorded stock balances")} icon={Boxes} />
      <StatCard title={t("Low stock products")} value={units(summary.low_stock_products)} note={t("Active products at or below minimum")} icon={CircleAlert} />
      <StatCard title={t("Out of stock products")} value={units(summary.out_of_stock_products)} note={t("Active products with no available stock")} icon={PackageX} />
      <StatCard title={t("Inventory value")} value={money(summary.inventory_value)} note={t("Current stock at unit cost")} icon={Wallet} />
    </section>
  );
}

function MovementHistory({ products }: { products: ProductOption[] | undefined }) {
  const { t, units, displayDate } = useLanguage();
  const [page, setPage] = useState(1);
  const [product, setProduct] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const datesValid = !from || !to || from <= to;
  const history = useCatalog({
    view: "movements", page, product: product || undefined, from: from || undefined, to: to || undefined,
  }, datesValid);

  return (
    <section className={card} aria-labelledby="movement-heading">
      <div className="space-y-4 border-b border-stone-100 p-4 sm:p-5">
        <h2 id="movement-heading" className="font-semibold">{t("Movement history")}</h2>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <Field label={t("Product")}>
            <select className={control} value={product} disabled={!products}
              onChange={(event) => { setProduct(event.target.value); setPage(1); }}>
              <option value="">{t("All products")}</option>
              {products?.map((option) => <option key={option.id} value={option.id}>{option.name} · {option.sku}</option>)}
            </select>
          </Field>
          <Field label={t("From date")}>
            <input className={control} type="date" value={from} max={to || undefined}
              onChange={(event) => { setFrom(event.target.value); setPage(1); }} />
          </Field>
          <Field label={t("To date")}>
            <input className={control} type="date" value={to} min={from || undefined}
              onChange={(event) => { setTo(event.target.value); setPage(1); }} />
          </Field>
        </div>
      </div>
      {!datesValid && <ErrorMessage message={t("The end date must be on or after the start date.")} />}
      {datesValid && history.error && <ErrorMessage message={history.error.message} retry={() => history.refetch()} />}
      {datesValid && history.isPending && <Skeleton rows={3} />}
      {datesValid && history.data && (history.data.rows.length ? (
        <Table name={t("Stock movement history")} headers={[t("Date"), t("Product"), t("Movement"), t("Quantity"), t("Previous stock"), t("New stock"), t("Reason and notes")]}>
          {history.data.rows.map((movement) => (
            <tr key={movement.id}>
              <td className="whitespace-nowrap">{displayDate(movement.created_at)}</td>
              <td><Link className={textLink} href={`/products/${movement.product_id}`}>{movement.product.name}</Link><div className="mt-1 text-xs text-slate-500">{movement.product.sku}</div></td>
              <td><Badge tone={movement.movement_type === "ADJUSTMENT" ? "blue" : movement.movement_type === "IN" ? "green" : "amber"}>{t(movementLabels[movement.movement_type])}</Badge></td>
              <td className="tabular-nums">{units(movement.quantity)}</td>
              <td className="tabular-nums">{units(movement.previous_stock)}</td>
              <td className="font-semibold tabular-nums">{units(movement.new_stock)}</td>
              <td className="max-w-64 break-words">
                {movement.reason ?? "—"}
                {movement.notes && <div className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{movement.notes}</div>}
                {movement.reference_type && movement.reference_type !== "manual" && <div className="mt-1 text-xs text-slate-600">{movement.reference_type}{movement.reference_id && ` · ${movement.reference_id}`}</div>}
              </td>
            </tr>
          ))}
        </Table>
      ) : <Empty title={t("No movements to show")} description={product || from || to ? t("Change the filters to see more movements.") : t("Recorded changes to stock will appear here.")} />)}
      {datesValid && history.data && <Pagination page={page} total={history.data.total} onPage={setPage} />}
    </section>
  );
}

export function Inventory() {
  const { t, units, money } = useLanguage();
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<MovementType | null>(null);
  const stock = useCatalog({ view: "stock", page });
  // The options query also supplies archived products for historical filtering.
  const options = useCatalog({ view: "productOptions" }, stock.isSuccess);
  const activeProducts = options.data?.filter((product) => product.is_active) ?? [];
  const stockData = stock.data;
  const canRecord = activeProducts.length > 0;

  return (
    <div className="space-y-6">
      <Heading title={t("Inventory")} description={t("Track stock balances, stock value, and movement history.")}
        actions={stockData && <>
          <button className={secondary} disabled={!canRecord} onClick={() => setDialog("OUT")}><ArrowUpFromLine size={16} /> {t("Stock out")}</button>
          <button className={secondary} disabled={!canRecord} onClick={() => setDialog("ADJUSTMENT")}><SlidersHorizontal size={16} /> {t("Stock adjustment")}</button>
          <button className={primary} disabled={!canRecord} onClick={() => setDialog("IN")}><ArrowDownToLine size={16} /> {t("Stock in")}</button>
        </>}
      />
      {stock.error && !stockData && <ErrorMessage message={stock.error.message} retry={() => stock.refetch()} />}
      {stock.isPending && <section className={card}><Skeleton /></section>}
      {stockData && (
        <>
          {options.error && <ErrorMessage message={options.error.message} retry={() => options.refetch()} />}
          {options.data && !canRecord && stockData.total > 0 && <p className="text-sm text-slate-600">{t("Add or restore an active product to record stock movements.")}</p>}
          <InventorySummary summary={stockData.summary} />
          <section className={card} aria-labelledby="balances-heading" aria-busy={stock.isPlaceholderData}>
            <div className="border-b border-stone-100 p-4 sm:p-5">
              <h2 id="balances-heading" className="font-semibold">{t("Stock balances")}</h2>
            </div>
            {stock.error && <ErrorMessage message={stock.error.message} retry={() => stock.refetch()} />}
            {stockData.rows.length ? (
              <Table name={t("Stock balances")} headers={[t("Product"), "SKU", t("Category"), t("Current stock"), t("Minimum stock"), t("Cost price"), t("Stock value"), t("Stock status")]}>
                {stockData.rows.map((row) => (
                  <tr key={row.product_id}>
                    <td><Link className={textLink} href={`/products/${row.product_id}`}>{row.name}</Link>{!row.is_active && <div className="mt-1 text-xs text-slate-500">{t("Archived")}</div>}</td>
                    <td>{row.sku}</td>
                    <td>{row.category_name ?? "—"}</td>
                    <td className="font-semibold tabular-nums">{units(row.current_stock)}</td>
                    <td className="tabular-nums">{units(row.minimum_stock)}</td>
                    <td className="whitespace-nowrap tabular-nums">{money(row.cost_price)}</td>
                    <td className="whitespace-nowrap tabular-nums">{money(row.stock_value)}</td>
                    <td><StockBadge status={row.stock_status} /></td>
                  </tr>
                ))}
              </Table>
            ) : <Empty title={t("No products in inventory")} description={page > 1 ? t("Go back to see more stock balances.") : t("Add a product to see its stock balance here.")} />}
            <Pagination page={page} total={stockData.total} onPage={setPage} />
          </section>
        </>
      )}
      {stockData && <MovementHistory products={options.data} />}
      {dialog && stockData && <MovementForm type={dialog} products={activeProducts} onClose={() => { setDialog(null); setPage(1); }} />}
    </div>
  );
}
