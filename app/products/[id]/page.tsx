import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductDetails } from "@/components/catalog/products";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <ProductDetails id={id} />;
}
