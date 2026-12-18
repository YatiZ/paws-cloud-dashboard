import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { CatalogProvider } from "@/components/catalog/provider";
import { LanguageProvider } from "@/components/language-provider";
import { languageCookie, pageTitle, readLanguage, translate } from "@/lib/i18n/messages";

async function preferredLanguage() {
  return readLanguage((await cookies()).get(languageCookie)?.value);
}

export async function generateMetadata(): Promise<Metadata> {
  const language = await preferredLanguage();
  return {
    title: pageTitle(language),
    description: translate(language, "Paws Cloud internal pet shop management dashboard"),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = await preferredLanguage();
  return (
    <html lang={language}>
      <body>
        <LanguageProvider initialLanguage={language}>
          <Sidebar />
          <main className="min-h-screen lg:pl-[260px]">
            <div className="mx-auto max-w-[1600px] px-5 pb-10 pt-20 sm:px-8 lg:px-10 lg:pt-9">
              <CatalogProvider>{children}</CatalogProvider>
            </div>
          </main>
        </LanguageProvider>
      </body>
    </html>
  );
}
