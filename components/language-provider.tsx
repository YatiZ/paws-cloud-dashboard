"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { languageCookie, pageTitle, translate, type Language, type Message } from "@/lib/i18n/messages";

const LanguageContext = createContext<{ language: Language; changeLanguage: (next: Language) => void } | null>(null);

export function LanguageProvider({ initialLanguage, children }: { initialLanguage: Language; children: ReactNode }) {
  const [language, setLanguage] = useState(initialLanguage);

  function changeLanguage(next: Language) {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${languageCookie}=${next}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
    document.documentElement.lang = next;
    document.title = pageTitle(next);
    setLanguage(next);
  }

  return <LanguageContext.Provider value={{ language, changeLanguage }}>{children}</LanguageContext.Provider>;
}

function formatters(locale: string) {
  return {
    units: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    percent: new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    calendarDate: new Intl.DateTimeFormat(locale, {
      timeZone: "Asia/Yangon", year: "numeric", month: "short", day: "numeric",
    }),
    date: new Intl.DateTimeFormat(locale, {
      timeZone: "Asia/Yangon", year: "numeric", month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit",
    }),
  };
}

const formats = { en: formatters("en"), my: formatters("my-MM-u-nu-mymr") };

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("LanguageProvider is required.");
  const { language, changeLanguage } = context;
  const format = formats[language];
  const localizeDigits = (value: string) => language === "my"
    ? value.replace(/[0-9]/g, (digit) => "၀၁၂၃၄၅၆၇၈၉"[Number(digit)])
    : value;
  const units = (amount: number) => localizeDigits(format.units.format(amount));
  const t = (message: Message, values?: Record<string, string | number>) => translate(language, message, values);

  return {
    language, changeLanguage, t,
    message: (value: string) => translate(language, value),
    money: (amount: number) => `${units(amount)} ${t("Ks")}`,
    units,
    percent: (value: number) => localizeDigits(format.percent.format(value / 100)),
    displayCalendarDate: (value: string) => localizeDigits(format.calendarDate.format(new Date(value))),
    displayDate: (value: string) => localizeDigits(format.date.format(new Date(value))),
  };
}
