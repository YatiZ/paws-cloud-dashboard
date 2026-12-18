"use client";

import { useLanguage } from "@/components/language-provider";
import type { Message } from "@/lib/i18n/messages";
import { Construction } from "lucide-react";

export function ModulePlaceholder({ title, description, nextSteps }: { title: Message; description: Message; nextSteps: Message[] }) {
  const { t } = useLanguage();
  return <div className="space-y-6"><div><p className="text-sm font-medium text-sky-700">{t("Paws Cloud workspace")}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{t(title)}</h1><p className="mt-2 text-sm text-slate-500">{t(description)}</p></div><section className="rounded-2xl border border-stone-200 bg-white p-8"><div className="mx-auto max-w-lg text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-700"><Construction size={25}/></div><h2 className="mt-4 text-lg font-semibold text-slate-900">{t("Module foundation is ready")}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{t("This page is reserved in the application structure. The next step is to connect its forms, tables and actions to Supabase.")}</p><ul className="mt-5 space-y-2 text-left text-sm text-slate-600">{nextSteps.map(step => <li key={step} className="flex gap-2"><span className="text-sky-600">•</span>{t(step)}</li>)}</ul></div></section></div>;
}
