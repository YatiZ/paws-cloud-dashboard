"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/components/language-provider";
import type { CatalogResults, Command, ReadInput } from "./model";

export class RequestError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new RequestError(response.status, body?.message ?? "The request failed. Try again.");
  return body;
}

export function jsonRequest(body: unknown): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

export function useCatalog<T extends ReadInput>(input: T, enabled = true) {
  return useQuery({
    queryKey: ["catalog", input],
    enabled,
    placeholderData: input.view === "stock" ? keepPreviousData : undefined,
    queryFn: ({ signal }) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(input)) {
        if (value !== undefined && value !== "") params.set(key, String(value));
      }
      return request<CatalogResults[T["view"]]>(`/api/catalog?${params}`, { signal });
    },
  });
}

type QueryView = keyof CatalogResults;
const affectedQueries: Record<Command["action"], QueryView[]> = {
  saveProduct: ["products", "product", "productOptions", "stock", "movements"],
  productStatus: ["products", "product", "productOptions", "stock"],
  saveCategory: ["categories", "products", "product", "stock"],
  categoryStatus: ["categories", "products", "product", "stock"],
  recordMovement: ["stock", "product", "movements"],
  saveOrderPayment: ["orders"],
};

export function useCatalogMutation(successMessage: string, onSaved: () => void) {
  const client = useQueryClient();
  const { message } = useLanguage();
  return useMutation({
    mutationFn: (command: Command) => request("/api/catalog", jsonRequest(command)),
    onSuccess: async (_, command) => {
      await client.invalidateQueries({
        predicate: ({ queryKey }) => (
          queryKey[0] === "catalog"
          && affectedQueries[command.action].includes((queryKey[1] as ReadInput).view)
        ),
      });
      toast.success(successMessage);
      onSaved();
    },
    onError: (error) => toast.error(message(error.message)),
  });
}
