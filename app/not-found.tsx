"use client";

import Link from "next/link";
import { Heading, secondary } from "@/components/catalog/shared";
import { useLanguage } from "@/components/language-provider";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <Heading title={t("Page not found")}
      actions={<Link className={secondary} href="/">{t("Back to overview")}</Link>} />
  );
}
