"use client";

import { useLanguage } from "@/components/language-provider";
import { LanguageSelect } from "@/components/language-select";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { PawPrint, LayoutDashboard, Package, Tags, Boxes, ShoppingCart, Truck, Receipt, ChartNoAxesCombined, Users, Settings, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Products", href: "/products", icon: Package },
  { label: "Categories", href: "/categories", icon: Tags },
  { label: "Inventory", href: "/inventory", icon: Boxes },
  { label: "Orders & Sales", href: "/orders", icon: ShoppingCart },
  { label: "Purchases & Imports", href: "/purchases", icon: Truck },
  { label: "Expenses", href: "/expenses", icon: Receipt },
  { label: "Finance & Reports", href: "/finance", icon: ChartNoAxesCombined },
  { label: "Shareholders", href: "/shareholders", icon: Users },
  { label: "Settings", href: "/settings", icon: Settings },
] as const;

export function Sidebar() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return <>
    <button aria-label={t("Open navigation")} onClick={() => setOpen(true)} className="fixed left-4 top-4 z-40 rounded-xl border border-stone-200 bg-white p-2.5 shadow-sm lg:hidden"><Menu size={19}/></button>
    {open && <button aria-label={t("Close navigation overlay")} className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" onClick={() => setOpen(false)} />}
    <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col overflow-y-auto border-r border-stone-200 bg-white px-4 py-5 transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
      <div className="mb-9 flex items-center justify-between px-2">
        <div className="flex items-center gap-3"><div className="rounded-2xl bg-sky-100 p-2.5 text-sky-700"><PawPrint size={23}/></div><div><p className="text-lg font-bold tracking-tight text-slate-900">Paws Cloud</p><p className="text-xs text-slate-500">{t("Pet Shop Manager")}</p></div></div>
        <button aria-label={t("Close navigation")} onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-stone-100 lg:hidden"><X size={18}/></button>
      </div>
      <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("Workspace")}</p>
      <nav className="space-y-1">
        {navigation.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href));
          return <Link key={href} href={href} onClick={() => setOpen(false)} className={cn("flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition", active ? "bg-sky-50 text-sky-800" : "text-slate-600 hover:bg-stone-50 hover:text-slate-900")}><Icon className="shrink-0" size={18} strokeWidth={1.8}/>{t(label)}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sky-600"/>}</Link>;
        })}
      </nav>
      <LanguageSelect className="mt-5 mb-4 px-2" />
      <div className="mt-auto shrink-0 rounded-2xl bg-[#f5f8fa] p-4"><div className="mb-2 flex items-center gap-2 text-sky-700"><PawPrint size={16}/><span className="text-xs font-semibold">{t("Because Every Paw Deserves Love!")}</span></div><p className="text-xs leading-5 text-slate-500">{t("Your business, all in one place.")}</p></div>
    </aside>
  </>;
}
