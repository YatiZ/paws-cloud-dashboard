# Paws Cloud Admin Dashboard

Paws Cloud’s internal pet shop operations dashboard. The Products & Inventory module includes the product catalog, categories, stock balances, and stock movement history.

## Requirements

- Node.js 20.9+
- pnpm
- A Supabase project

## Install and run

```bash
pnpm install
cp .env.example .env.local
pnpm dev --hostname 127.0.0.1
```

Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in `.env.local` to your Supabase project URL and server-side secret key. Open [Paws Cloud locally](http://localhost:3000/products). Paws Cloud opens directly to the catalog without a user account. Anyone who can reach the dashboard can view and change its data, so run it locally or on a trusted private network. [Supabase API key documentation](https://supabase.com/docs/guides/getting-started/api-keys)

## Connect the existing Supabase database

The catalog uses `categories`, `products`, and `inventory_movements`. Inventory reads `products.current_stock`, which defaults to zero. Stock forms call `public.record_stock_movement(p_product_id, p_movement_type, p_quantity, p_reason, p_notes)`. Use the SQL migration already applied to your Supabase project. The older scripts in this repo describe the starter database and have a different inventory contract.

The Next.js server uses the Supabase server key. The server role needs to read the three tables, insert and update editable catalog fields, and execute the stock RPC. RLS stays enabled. In development, catalog errors show the Supabase error code, message, details, and hint when available.

If Supabase returns `42501` or `Authentication required`, check the server role’s grants and the RPC caller check. The [server access SQL](supabase/catalog_server_access.sql) records the catalog grants and stock function change applied to the hosted Paws Cloud project as `enable_server_catalog_on_existing_schema`.

Stock quantities use up to two decimal places. Stock Adjustment takes the new positive balance. Use Stock Out for the full remaining amount to bring stock to zero.

## Test Products & Inventory

1. Open **Products** and add a product with SKU `TEST-FOOD-01`, category **Cat Food**, unit cost **8,000 Ks**, selling price **10,000 Ks**, and minimum stock **5**. Open its details and verify zero stock, **2,000 Ks** expected profit per unit, and **20%** expected margin.
2. Try creating a product with SKU `TEST-FOOD-01`. Verify the duplicate error. Edit the original product, then verify search by name and SKU, category and status filters, and pagination once the list exceeds 15 products.
3. Open **Categories**, create and edit a category, assign it to a product, and archive the category. The existing assignment stays visible, and the archived category is unavailable for new assignments. The database rejects deletion of categories used by products.
4. Open **Inventory**. Record **Stock in** of 10 units, **Stock out** of 6, then a **Stock adjustment** setting the balance to 2. Verify the history shows **0 → 10 → 4 → 2**, the stock status is **Low Stock**, and the stock value is **16,000 Ks**. Filter history by product and date.
5. Try taking 3 units out when 2 remain, or enter a quantity with three decimal places. Both should fail without creating a movement.
6. Archive the test product. Verify it appears when filtering for inactive products, its existing stock and movement history remain visible, and new movements require restoring it. Use **Restore** to reactivate it.

Run `pnpm typecheck`, `pnpm lint`, and `pnpm build` to check the application. If your environment blocks Turbopack worker sockets, run `pnpm build --webpack` for the production build.

## Inventory and accounting rules

- Stock balances come from the products table. Stock changes and movement history go through the existing database function. If a stock request times out, check the movement history before retrying.
- Positive stock at or below the minimum is low stock. Zero and negative balances are out of stock. Replenishment alerts count active products. Stock units and valuation include archived products carrying a balance.
- Product cost is maintained in the catalog. Expected unit profit and margin use catalog prices. Actual COGS is stored separately using order item cost snapshots.
- Inventory purchases increase inventory and COGS is recognized when goods are sold. Keep cash flow separate from profit.
- Allocate shared import costs proportionally by purchase value.
- Record packaging on each order. The current reference is 1,019 Ks per order. For multiple items, allocate packaging across the items for profitability reporting.
- An expense payer is recorded separately from shareholder contributions.

Orders, purchases, expenses, finance, and shareholders retain their starter pages.
