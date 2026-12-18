"use client";

import { useLanguage } from "@/components/language-provider";
import { ChevronLeft, ChevronRight, CircleAlert, PackageOpen } from "lucide-react";
import type { ReactNode } from "react";
import type { ZodError } from "zod";
import { pageSize } from "@/lib/catalog/model";
import { cn } from "@/lib/utils";

export const buttonStyle = "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:pointer-events-none disabled:opacity-50";
export const primary = cn(buttonStyle, "bg-slate-900 text-white shadow-sm hover:bg-slate-700");
export const secondary = cn(buttonStyle, "border border-stone-200 bg-white text-slate-700 hover:bg-stone-50");
export const danger = cn(buttonStyle, "bg-rose-700 text-white hover:bg-rose-800");
export const control = "min-h-10 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:bg-stone-100";
export const card = "min-w-0 rounded-2xl border border-stone-200 bg-white";
export const textLink = "font-semibold text-sky-800 hover:underline";
export const formActions = "mt-5 flex flex-wrap justify-end gap-2";

export function Heading({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-2 text-sm text-slate-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  const { language, message, t } = useLanguage();
  const localizedError = error && message(error);
  return (
    <label className="block min-w-0 space-y-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      {children}
      {error && <span className="block text-xs text-rose-800">{language === "my" && localizedError === error ? t("Check the submitted values.") : localizedError}</span>}
    </label>
  );
}

export function validationErrors(error: ZodError) {
  return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0]), issue.message]));
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "red" | "blue" }) {
  const tones = {
    neutral: "bg-stone-100 text-slate-700",
    green: "bg-emerald-50 text-emerald-800",
    amber: "bg-amber-50 text-amber-900",
    red: "bg-rose-50 text-rose-800",
    blue: "bg-sky-50 text-sky-800",
  };
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", tones[tone])}>{children}</span>;
}

export function StockBadge({ status }: { status: "In Stock" | "Low Stock" | "Out of Stock" }) {
  const { t } = useLanguage();
  const tone = status === "In Stock" ? "green" : status === "Low Stock" ? "amber" : "red";
  return <Badge tone={tone}>{t(status)}</Badge>;
}

export function Table({ name, headers, children }: { name: string; headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={name}>
      <table aria-label={name} className="w-full min-w-max text-left text-sm [&_td]:px-4 [&_td]:py-3.5 [&_th]:px-4 [&_th]:py-3">
        <thead className="border-b border-stone-200 bg-stone-50 text-xs text-slate-600">
          <tr>{headers.map((header) => <th key={header} scope="col" className="font-semibold">{header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-stone-100 text-slate-700">{children}</tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const { t, units } = useLanguage();
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  if (lastPage === 1 && page === 1) return null;
  return (
    <nav aria-label={t("Pagination")} className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 px-4 py-3 text-sm text-slate-600">
      <p>{t("Page {page} of {pages} · {total} results", { page: units(page), pages: units(lastPage), total: units(total) })}</p>
      <div className="flex gap-2">
        <button type="button" className={secondary} disabled={page <= 1} onClick={() => onPage(Math.min(lastPage, page - 1))}>
          <ChevronLeft size={16} /> {t("Previous")}
        </button>
        <button type="button" className={secondary} disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
          {t("Next")} <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}

export function Empty({ title, description }: { title: string; description?: string }) {
  return (
    <div className="px-5 py-12 text-center">
      <PackageOpen className="mx-auto text-slate-400" size={28} />
      <p className="mt-3 font-semibold text-slate-800">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
    </div>
  );
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  const { t } = useLanguage();
  return (
    <div role="status" aria-label={t("Loading")} className="space-y-3 p-4">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden className="h-9 animate-pulse rounded-lg bg-stone-100 motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function ErrorMessage({ message, retry }: { message: string; retry?: () => void }) {
  const { t, message: localizeMessage } = useLanguage();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-100 bg-rose-50 p-3 text-sm text-rose-900">
      <CircleAlert size={17} /> <span className="flex-1">{localizeMessage(message)}</span>
      {retry && <button className={secondary} onClick={retry}>{t("Try again")}</button>}
    </div>
  );
}
