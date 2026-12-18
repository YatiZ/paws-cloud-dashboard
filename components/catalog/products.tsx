"use client";

import { useLanguage } from "@/components/language-provider";
import { Archive, ArrowLeft, ImageOff, Pencil, Plus, RotateCcw, Search, Tags } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { expectedProfit, type Product } from "@/lib/catalog/model";
import { useCatalog } from "@/lib/catalog/queries";
import { cn } from "@/lib/utils";
import { ProductForm } from "./product-form";
import {
  Badge, card, control, Empty, ErrorMessage, Field, Heading, Pagination,
  primary, secondary, Skeleton, StockBadge, Table, textLink,
} from "./shared";
import { StatusDialog } from "./status-dialog";

type ProductDialog = { type: "form"; product?: Product } | { type: "status"; product: Product };
type StatusFilter = "all" | "active" | "inactive";

export function Products() {
  const { t, money } = useLanguage();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<ProductDialog | null>(null);
  const deferredSearch = useDeferredValue(search);
  const products = useCatalog({ view: "products", page, search: deferredSearch, category: category || undefined, status });
  const categories = useCatalog({ view: "categories" }, products.isSuccess);

  return (
    <div className="space-y-6">
      <Heading title={t("Products")} description={t("Manage the catalog, pricing, and product availability.")}
        actions={products.data && <>
          <Link className={secondary} href="/categories"><Tags size={16} /> {t("Categories")}</Link>
          <button className={primary} disabled={!categories.data} onClick={() => setDialog({ type: "form" })}><Plus size={17} /> {t("Add product")}</button>
        </>}
      />
      {products.isError && !products.data ? <ErrorMessage message={products.error.message} retry={() => products.refetch()} /> : (
        <section className={card} aria-label={t("Product catalog")}>
          <div className="grid items-end gap-3 border-b border-stone-100 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <Field label={t("Search")}>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-3 text-slate-500" />
                <input className={cn(control, "pl-9")} placeholder={t("Product name or SKU")} type="search"
                  maxLength={160} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </div>
            </Field>
            <Field label={t("Category")}>
              <select className={control} value={category} disabled={!categories.data}
                onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
                <option value="">{t("All categories")}</option>
                {categories.data?.map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_active ? "" : ` (${t("Archived")})`}</option>)}
              </select>
            </Field>
            <Field label={t("Status")}>
              <select className={control} value={status} onChange={(event) => { setStatus(event.target.value as StatusFilter); setPage(1); }}>
                <option value="all">{t("All statuses")}</option><option value="active">{t("Active")}</option><option value="inactive">{t("Inactive")}</option>
              </select>
            </Field>
          </div>
          {categories.error && <ErrorMessage message={categories.error.message} retry={() => categories.refetch()} />}
          {products.error && <ErrorMessage message={products.error.message} retry={() => products.refetch()} />}
          {products.isPending && <Skeleton />}
          {products.data && (products.data.rows.length ? (
            <Table name={t("Products")} headers={[t("Product"), "SKU", t("Category"), t("Unit cost"), t("Selling price"), t("Status"), t("Actions")]}>
              {products.data.rows.map((product) => (
                <tr key={product.id}>
                  <td><Link className={textLink} href={`/products/${product.id}`}>{product.name}</Link>{product.brand && <div className="mt-1 text-xs text-slate-500">{product.brand}</div>}</td>
                  <td>{product.sku}</td>
                  <td>{product.category?.name ?? "—"}</td>
                  <td className="tabular-nums">{money(product.cost_price)}</td>
                  <td className="tabular-nums">{money(product.selling_price)}</td>
                  <td><Badge tone={product.is_active ? "green" : "neutral"}>{product.is_active ? t("Active") : t("Archived")}</Badge></td>
                  <td>
                    <div className="flex gap-2">
                      <button className={secondary} aria-label={t("Edit {name}", { name: product.name })} disabled={!categories.data}
                        onClick={() => setDialog({ type: "form", product })}><Pencil size={15} /> {t("Edit")}</button>
                      <button className={secondary} aria-label={t(product.is_active ? "Archive {name}" : "Restore {name}", { name: product.name })}
                        onClick={() => setDialog({ type: "status", product })}>
                        {product.is_active ? <Archive size={15} /> : <RotateCcw size={15} />}{product.is_active ? t("Archive") : t("Restore")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          ) : <Empty title={search || category || status !== "all" ? t("No matching products") : t("No products to show")}
            description={search || category || status !== "all" ? t("Try another search or change the filters.") : t("Add a product to start building your catalog.")} />)}
          {products.data && <Pagination page={page} total={products.data.total} onPage={setPage} />}
        </section>
      )}
      {dialog?.type === "form" && categories.data && <ProductForm product={dialog.product} categories={categories.data} onClose={() => setDialog(null)} />}
      {dialog?.type === "status" && <StatusDialog target="product" record={dialog.product} onClose={() => setDialog(null)} />}
    </div>
  );
}

function ProductImage({ url }: { url: string | null }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  const safe = url && /^https?:\/\//i.test(url);
  return (
    <div className="relative grid aspect-square w-full max-w-64 place-items-center overflow-hidden rounded-xl bg-stone-100 text-slate-400">
      {safe && !failed ? (
        <Image src={url} alt={t("Product photo")} fill sizes="256px" unoptimized referrerPolicy="no-referrer" className="object-contain" onError={() => setFailed(true)} />
      ) : <ImageOff size={28} aria-label={t("No product image")} />}
    </div>
  );
}

export function ProductDetails({ id }: { id: string }) {
  const { t, money, units, displayDate, percent } = useLanguage();
  const details = useCatalog({ view: "product", id });
  const data = details.data;
  const [dialog, setDialog] = useState<"edit" | "status" | null>(null);
  const categories = useCatalog({ view: "categories" }, dialog === "edit");
  const back = <Link href="/products" className={textLink}><ArrowLeft size={16} className="mr-2 inline" /> {t("Products")}</Link>;

  if (details.error && !data) return <div className="space-y-6">{back}<Heading title={t("Product details")} /><ErrorMessage message={details.error.message} retry={() => details.refetch()} /></div>;
  if (!data) return <div className="space-y-6">{back}<Heading title={t("Product details")} /><section className={card}><Skeleton /></section></div>;

  const { product, stock } = data;
  const { profit, margin } = expectedProfit(product);
  const fields = [
    [t("Category"), product.category?.name ?? t("Uncategorized")],
    [t("Brand"), product.brand ?? "—"],
    [t("Unit"), product.unit],
    [t("Current stock"), units(stock.current_stock)],
    [t("Minimum stock"), units(product.minimum_stock)],
    [t("Stock status"), <StockBadge key="stock" status={stock.stock_status} />],
    [t("Created"), displayDate(product.created_at)],
    [t("Last updated"), displayDate(product.updated_at)],
  ] as const;
  const pricing = [
    [t("Unit cost"), money(product.cost_price)],
    [t("Selling price"), money(product.selling_price)],
    [t("Expected profit per unit"), money(profit)],
    [t("Expected profit margin"), margin === null ? "—" : percent(margin)],
  ];

  return (
    <div className="space-y-6">
      {back}
      <Heading title={product.name} description={product.sku} actions={
        <>
          <button className={secondary} onClick={() => setDialog("status")}>
            {product.is_active ? <Archive size={16} /> : <RotateCcw size={16} />}{product.is_active ? t("Archive") : t("Restore")}
          </button>
          <button className={primary} onClick={() => setDialog("edit")}><Pencil size={16} /> {t("Edit product")}</button>
        </>
      } />
      {details.error && <ErrorMessage message={details.error.message} retry={() => details.refetch()} />}
      <div className={cn(card, "grid gap-6 p-5 sm:grid-cols-[minmax(0,12rem)_1fr] sm:p-6")}>
        <ProductImage key={product.image_url} url={product.image_url} />
        <div className="min-w-0 space-y-4">
          <Badge tone={product.is_active ? "green" : "neutral"}>{product.is_active ? t("Active") : t("Archived")}</Badge>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {fields.map(([label, value]) => <div key={label}><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold">{value}</dd></div>)}
          </dl>
          {product.description && <p className="whitespace-pre-wrap break-words border-t border-stone-100 pt-4 text-sm text-slate-700">{product.description}</p>}
        </div>
      </div>
      <section className={cn(card, "p-5 sm:p-6")}>
        <h2 className="font-semibold">{t("Pricing and expected profit")}</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {pricing.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-stone-50 px-4 py-3"><dt className="text-sm text-slate-600">{label}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd></div>
          ))}
        </dl>
        {margin === null && <p className="mt-3 text-sm text-slate-600">{t("Margin is unavailable when selling price is zero.")}</p>}
      </section>
      {dialog === "edit" && (categories.data ? <ProductForm product={product} categories={categories.data} onClose={() => setDialog(null)} /> : (
        <section className={card} aria-label={t("Loading product form")}>
          {categories.error ? <ErrorMessage message={categories.error.message} retry={() => categories.refetch()} /> : <Skeleton rows={2} />}
        </section>
      ))}
      {dialog === "status" && <StatusDialog target="product" record={product} onClose={() => setDialog(null)} />}
    </div>
  );
}
