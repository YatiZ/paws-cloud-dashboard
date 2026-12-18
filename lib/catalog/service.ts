import type { PostgrestError } from "@supabase/supabase-js";
import type { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import {
  pageSize, type CatalogResults, type Category, type Movement, type OrderRow, type Product, type ProductOption,
  type PackagingMaterial, type Shareholder, type StockRow, type Summary, type commandSchema, type readSchema,
} from "./model";

export class CatalogError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function catalogConnection() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new CatalogError(503, "Configure SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.");
  }
  return createServerClient(url, secretKey);
}

type Db = ReturnType<typeof createServerClient>;
type Read = z.output<typeof readSchema>;
type Command = z.output<typeof commandSchema>;
const productFields = "id,name,sku,category_id,brand,description,image_url,unit,cost_price,selling_price,current_stock,minimum_stock,is_active,created_at,updated_at,category:categories(id,name,is_active)";
const stockFields = "id,name,sku,category_id,is_active,minimum_stock,cost_price,current_stock,category:categories(name)";
type StockTotals = Pick<Product, "current_stock" | "minimum_stock" | "cost_price" | "is_active">;
type StockProduct = StockTotals & Pick<Product, "id" | "name" | "sku"> & { category: { name: string } | null };

function stockStatus(product: StockTotals): StockRow["stock_status"] {
  if (product.current_stock <= 0) return "Out of Stock";
  return product.current_stock <= product.minimum_stock ? "Low Stock" : "In Stock";
}

function stockRow(product: StockProduct): StockRow {
  return {
    product_id: product.id,
    name: product.name,
    sku: product.sku,
    category_name: product.category?.name ?? null,
    is_active: product.is_active,
    minimum_stock: product.minimum_stock,
    cost_price: product.cost_price,
    current_stock: product.current_stock,
    stock_value: product.current_stock * product.cost_price,
    stock_status: stockStatus(product),
  };
}

async function inventorySummary(db: Db): Promise<Summary> {
  const products = await collectOptions<StockTotals>((from, to) => db.from("products")
    .select("current_stock,minimum_stock,cost_price,is_active").order("id")
    .range(from, to).returns<StockTotals[]>());
  const summary: Summary = {
    total_products: products.length, total_stock_units: 0,
    low_stock_products: 0, out_of_stock_products: 0, inventory_value: 0,
  };
  for (const product of products) {
    summary.total_stock_units += product.current_stock;
    summary.inventory_value += product.current_stock * product.cost_price;
    if (!product.is_active) continue;
    const status = stockStatus(product);
    if (status === "Low Stock") summary.low_stock_products++;
    if (status === "Out of Stock") summary.out_of_stock_products++;
  }
  return summary;
}

function check(error: PostgrestError | null, duplicate?: string) {
  if (!error) return;
  let status = 500;
  let message = "Could not access catalog data. Check the Supabase connection.";
  switch (error.code) {
    case "23505":
      status = 409;
      message = duplicate ?? "This record already exists.";
      break;
    case "23514":
    case "P0001":
      status = 422;
      message = error.message;
      break;
    case "P0002":
    case "PGRST116":
      status = 404;
      message = "The record was not found.";
      break;
    case "42501":
      status = 503;
      message = "The Supabase server role is missing catalog permissions.";
      break;
  }
  if (process.env.NODE_ENV === "development") {
    message = [error.code && `[${error.code}]`, error.message, error.details, error.hint].filter(Boolean).join(" ");
  }
  throw new CatalogError(status, message);
}

function result<T>(response: { data: T | null; error: PostgrestError | null }): T {
  check(response.error);
  if (response.data === null) throw new CatalogError(404, "The record was not found.");
  return response.data;
}

function bounds(page: number) {
  const start = (page - 1) * pageSize;
  return [start, start + pageSize - 1] as const;
}

// Escape SQL pattern characters, then quote the value for PostgREST's .or grammar.
function searchPattern(value: string) {
  const pattern = value.replace(/[\\_%]/g, "\\$&");
  return `"%${pattern.replace(/[\\"]/g, "\\$&")}%"`;
}

function paged<T>(response: { data: T[] | null; count: number | null; error: PostgrestError | null }) {
  if (response.error?.code === "PGRST103") {
    return { rows: [], total: response.count ?? 0 };
  }
  return { rows: result(response), total: response.count ?? 0 };
}

async function listProducts(db: Db, input: Extract<Read, { view: "products" }>): Promise<CatalogResults["products"]> {
  const query = db.from("products").select(productFields, { count: "exact" });
  if (input.category) query.eq("category_id", input.category);
  if (input.status !== "all") query.eq("is_active", input.status === "active");
  if (input.search) {
    const pattern = searchPattern(input.search);
    query.or(`name.ilike.${pattern},sku.ilike.${pattern}`);
  }
  const response = await query.order("name").order("id").range(...bounds(input.page)).returns<Product[]>();
  return paged(response);
}

async function collectOptions<T>(load: (from: number, to: number) => PromiseLike<{
  data: T[] | null; error: PostgrestError | null;
}>): Promise<T[]> {
  const rows: T[] = [];
  const batchSize = 100;
  for (let from = 0; ; from += batchSize) {
    const batch = result(await load(from, from + batchSize - 1));
    rows.push(...batch);
    if (batch.length < batchSize) return rows;
  }
}

export async function readCatalog(db: Db, input: Read): Promise<CatalogResults[keyof CatalogResults]> {
  switch (input.view) {
    case "products":
      return listProducts(db, input);
    case "product": {
      const product = result(await db.from("products").select(productFields)
        .eq("id", input.id).maybeSingle<Product>());
      return { product, stock: stockRow(product) };
    }
    case "categories":
      return collectOptions<Category>((from, to) => db.from("categories").select("*")
        .order("name").order("id").range(from, to).returns<Category[]>());
    case "shareholders":
      return collectOptions<Shareholder>((from, to) => db.from("shareholders")
        .select("id,name,initial_investment,ownership_percentage,profit_sharing_percentage,loss_sharing_percentage,responsibility_units")
        .order("name").order("id").range(from, to).returns<Shareholder[]>());
    case "orders": {
      const response = await db.from("orders")
        .select("id,order_number,order_date,status,discount,total_amount,payment_status,payment_method,delivery_address,customer:customers(name,phone,address),items:order_items(id,product_name,quantity,unit_price,subtotal)", { count: "exact" })
        .order("order_date", { ascending: false }).order("id").order("product_name", { referencedTable: "order_items" })
        .range(...bounds(input.page)).returns<OrderRow[]>();
      return paged(response);
    }
    case "packaging":
      return collectOptions<PackagingMaterial>((from, to) => db.from("packaging_materials")
        .select("id,name,unit_cost,current_stock,is_active")
        .order("name").order("id").range(from, to).returns<PackagingMaterial[]>());
    case "productOptions":
      return collectOptions<ProductOption>((from, to) => db.from("products").select("id,name,sku,is_active")
        .order("name").order("id").range(from, to).returns<ProductOption[]>());
    case "stock": {
      const [response, summary] = await Promise.all([
        db.from("products").select(stockFields, { count: "exact" })
          .order("name").order("id").range(...bounds(input.page)).returns<StockProduct[]>(),
        inventorySummary(db),
      ]);
      const { rows, total } = paged(response);
      return { rows: rows.map(stockRow), total, summary };
    }
    case "movements": {
      const query = db.from("inventory_movements")
        .select("id,product_id,movement_type,quantity,previous_stock,new_stock,reason,notes,reference_type,reference_id,created_at,product:products(name,sku)", { count: "exact" });
      if (input.product) query.eq("product_id", input.product);
      // Calendar filters use Myanmar business days and an exclusive upper bound.
      if (input.from) query.gte("created_at", `${input.from}T00:00:00+06:30`);
      if (input.to) {
        const end = new Date(`${input.to}T00:00:00+06:30`);
        end.setUTCDate(end.getUTCDate() + 1);
        query.lt("created_at", end.toISOString());
      }
      const response = await query.order("created_at", { ascending: false }).order("id", { ascending: false })
        .range(...bounds(input.page)).returns<Movement[]>();
      return paged(response);
    }
  }
}

export async function writeCatalog(db: Db, command: Command) {
  switch (command.action) {
    case "saveProduct": {
      const query = command.id
        ? db.from("products").update(command.values).eq("id", command.id)
        : db.from("products").insert(command.values);
      const response = await query.select("id").single<{ id: string }>();
      check(response.error, "A product with this SKU already exists.");
      return result(response);
    }
    case "productStatus":
      return result(await db.from("products").update({ is_active: command.is_active })
        .eq("id", command.id).select("id").single<{ id: string }>());
    case "saveCategory": {
      const query = command.id
        ? db.from("categories").update(command.values).eq("id", command.id)
        : db.from("categories").insert(command.values);
      const response = await query.select("id").single<{ id: string }>();
      check(response.error, "A category with this name already exists.");
      return result(response);
    }
    case "categoryStatus":
      return result(await db.from("categories").update({ is_active: command.is_active })
        .eq("id", command.id).select("id").single<{ id: string }>());
    case "saveOrderPayment": {
      const response = await db.rpc("save_order_payment", {
        p_order_id: command.id, p_method: command.method, p_received: command.received,
      });
      check(response.error);
      return { saved: true };
    }
    case "recordMovement": {
      const values = command.values;
      const response = await db.rpc("record_stock_movement", {
        p_product_id: values.product_id, p_movement_type: values.movement_type,
        p_quantity: values.amount, p_reason: values.reason, p_notes: values.notes,
      });
      check(response.error);
      return { recorded: true };
    }
  }
}
