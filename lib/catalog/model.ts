import { z } from "zod";

export const pageSize = 15;
export const movementTypes = ["IN", "OUT", "ADJUSTMENT"] as const;
export type MovementType = (typeof movementTypes)[number];

const textOrNull = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const decimal = (max: number) =>
  z.union([z.string(), z.number()]).transform((value) =>
    String(value).replace(/[၀-၉]/g, (digit) => String(digit.charCodeAt(0) - "၀".charCodeAt(0))),
  )
    .pipe(z.string().trim().regex(
      /^\d+(?:\.\d{1,2})?$/,
      "Enter a number with up to two decimal places.",
    )).transform(Number).pipe(z.number().min(0).max(max));

const catalogAmount = decimal(9_999_999_999_999.99);

const imageUrl = textOrNull(2048).pipe(z.url({ protocol: /^https?$/ }).nullable());
export const productSchema = z.object({
  name: z.string().trim().min(1, "Enter a product name.").max(160),
  sku: z.string().trim().min(1, "Enter a SKU.").max(100),
  category_id: z.uuid().nullable(),
  brand: textOrNull(120).nullable(),
  description: textOrNull(2000).nullable(),
  image_url: z.union([imageUrl, z.null()]),
  unit: z.string().trim().min(1, "Enter a unit.").max(40),
  cost_price: catalogAmount,
  selling_price: catalogAmount,
  minimum_stock: catalogAmount,
});
export const categorySchema = z.object({ name: z.string().trim().min(1, "Enter a category name.").max(100) });

export const movementSchema = z.object({
  product_id: z.uuid("Choose a product."),
  movement_type: z.enum(movementTypes),
  amount: catalogAmount,
  reason: z.string().trim().min(1, "Enter a reason.").max(300),
  notes: textOrNull(2000).nullable(),
}).superRefine((movement, ctx) => {
  if (movement.amount === 0) {
    const message = movement.movement_type === "ADJUSTMENT"
      ? "The new stock balance must be greater than zero. Use Stock out to clear the balance."
      : "Quantity must be greater than zero.";
    ctx.addIssue({ code: "custom", path: ["amount"], message });
  }
});

export const paymentMethodSchema = z.enum(["KPAY", "AYA_PAY", "COD"], "Choose a supported payment method.");
export type PaymentMethod = z.output<typeof paymentMethodSchema>;

export const commandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("saveProduct"), id: z.uuid().optional(), values: productSchema }),
  z.object({ action: z.literal("productStatus"), id: z.uuid(), is_active: z.boolean() }),
  z.object({ action: z.literal("saveCategory"), id: z.uuid().optional(), values: categorySchema }),
  z.object({ action: z.literal("categoryStatus"), id: z.uuid(), is_active: z.boolean() }),
  z.object({ action: z.literal("recordMovement"), values: movementSchema }),
  z.object({
    action: z.literal("saveOrderPayment"),
    id: z.uuid(),
    method: paymentMethodSchema,
    received: z.boolean(),
  }),
]);

const page = z.coerce.number().int().min(1).max(1_000_000).default(1);
export const readSchema = z.discriminatedUnion("view", [
  z.object({
    view: z.literal("products"),
    page,
    search: z.string().trim().max(160).default(""),
    category: z.uuid().optional(),
    status: z.enum(["active", "inactive", "all"]).default("all"),
  }),
  z.object({ view: z.literal("product"), id: z.uuid() }),
  z.object({ view: z.literal("categories") }),
  z.object({ view: z.literal("shareholders") }),
  z.object({ view: z.literal("orders"), page }),
  z.object({ view: z.literal("packaging") }),
  z.object({ view: z.literal("productOptions") }),
  z.object({ view: z.literal("stock"), page }),
  z.object({
    view: z.literal("movements"), page,
    product: z.uuid().optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  }),
]).refine((input) => input.view !== "movements" || !input.from || !input.to || input.from <= input.to,
  "The end date must be on or after the start date.");

export type Command = z.input<typeof commandSchema>;
export type ReadInput = z.input<typeof readSchema>;
export type Category = { id: string; name: string; is_active: boolean; created_at: string };
export type Product = z.output<typeof productSchema> & {
  id: string; created_at: string; updated_at: string; is_active: boolean; current_stock: number;
  category: Pick<Category, "id" | "name" | "is_active"> | null;
};
export type ProductOption = Pick<Product, "id" | "name" | "sku" | "is_active">;
export type StockRow = {
  product_id: string; name: string; sku: string; category_name: string | null;
  is_active: boolean; minimum_stock: number; cost_price: number; current_stock: number; stock_value: number;
  stock_status: "In Stock" | "Low Stock" | "Out of Stock";
};
export type Summary = {
  total_products: number; total_stock_units: number; low_stock_products: number;
  out_of_stock_products: number; inventory_value: number;
};
export type Movement = {
  id: string; product_id: string; movement_type: MovementType; quantity: number;
  previous_stock: number; new_stock: number; reason: string | null; notes: string | null;
  reference_type: string | null; reference_id: string | null; created_at: string;
  product: Pick<Product, "name" | "sku">;
};
export type Paged<T> = { rows: T[]; total: number };
export type Shareholder = {
  id: string; name: string; initial_investment: number; ownership_percentage: number;
  profit_sharing_percentage: number; loss_sharing_percentage: number; responsibility_units: number;
};
export type PackagingMaterial = {
  id: string; name: string; unit_cost: number; current_stock: number; is_active: boolean;
};
export type OrderRow = {
  id: string;
  order_number: string;
  order_date: string;
  status: "PENDING" | "CONFIRMED" | "PREPARING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "RETURNED";
  payment_status: "UNPAID" | "PARTIAL" | "PAID";
  payment_method: string | null;
  delivery_address: string | null;
  customer: { name: string; phone: string | null; address: string | null } | null;
  discount: number;
  total_amount: number;
  items: { id: string; product_name: string; quantity: number; unit_price: number; subtotal: number }[];
};
export type CatalogResults = {
  products: Paged<Product>;
  product: { product: Product; stock: StockRow };
  categories: Category[];
  shareholders: Shareholder[];
  orders: Paged<OrderRow>;
  packaging: PackagingMaterial[];
  productOptions: ProductOption[];
  stock: Paged<StockRow> & { summary: Summary };
  movements: Paged<Movement>;
};

export function expectedProfit(product: Pick<Product, "cost_price" | "selling_price">) {
  const profit = (Math.round(product.selling_price * 100) - Math.round(product.cost_price * 100)) / 100;
  return { profit, margin: product.selling_price === 0 ? null : (profit / product.selling_price) * 100 };
}
