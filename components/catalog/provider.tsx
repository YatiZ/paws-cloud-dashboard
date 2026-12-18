"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { useLanguage } from "@/components/language-provider";
import { RequestError } from "@/lib/catalog/queries";

export function CatalogProvider({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 20_000,
        retry: (failures, error) => failures < 1 && (!(error instanceof RequestError) || error.status >= 500),
      },
    },
  }));

  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster position="bottom-right" richColors closeButton
        containerAriaLabel={t("Notifications")} toastOptions={{ closeButtonAriaLabel: t("Close notification") }} />
    </QueryClientProvider>
  );
}
