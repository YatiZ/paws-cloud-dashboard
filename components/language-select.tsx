"use client";

import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/utils";

export function LanguageSelect({ className }: { className?: string }) {
  const { t, language, changeLanguage } = useLanguage();

  return (
    <label className={cn("block text-xs font-semibold text-slate-600", className)}>
      {t("Language")}
      <select
        className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-sky-600"
        value={language}
        onChange={(event) => changeLanguage(event.target.value === "my" ? "my" : "en")}
      >
        <option value="en" lang="en">English</option>
        <option value="my" lang="my">မြန်မာ</option>
      </select>
    </label>
  );
}
