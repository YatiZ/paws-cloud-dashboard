import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export function StatCard({ title, value, note, icon: Icon, trend }: { title: string; value: string; note: string; icon: LucideIcon; trend?: "up" | "down" }) {
  return <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
    <div className="flex items-start justify-between"><p className="text-sm font-medium text-slate-500">{title}</p><span className="rounded-xl bg-sky-50 p-2.5 text-sky-700"><Icon size={18}/></span></div>
    <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
    <p className="mt-2 flex items-center gap-1 text-xs text-slate-500">{trend === "up" ? <ArrowUpRight size={14} className="text-emerald-600"/> : trend === "down" ? <ArrowDownRight size={14} className="text-rose-600"/> : null}{note}</p>
  </section>;
}
