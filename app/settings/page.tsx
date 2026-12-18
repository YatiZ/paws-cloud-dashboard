"use client";

import { card, Heading } from "@/components/catalog/shared";
import { useLanguage } from "@/components/language-provider";
import { LanguageSelect } from "@/components/language-select";

export default function SettingsPage() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6">
      <Heading title={t("Settings")} />
      <section className={`${card} max-w-md p-5`}>
        <LanguageSelect />
      </section>
    </div>
  );
}
