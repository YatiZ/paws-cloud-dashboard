-- Paws Cloud initial schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create type public.product_status as enum ('active', 'archived');
create type public.purchase_status as enum ('draft', 'ordered', 'in_transit', 'received', 'cancelled');
create type public.order_status as enum ('pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'returned');
create type public.payment_status as enum ('unpaid', 'partially_paid', 'paid', 'refunded');
create type public.stock_movement_type as enum ('purchase_received', 'sale', 'sale_reversal', 'adjustment_in', 'adjustment_out', 'return');

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text,
  phone text,
  address text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text unique,
  name text not null,
  category_id uuid references public.categories(id) on delete set null,
  brand text,
  description text,
  image_url text,
  unit text not null default 'pcs',
  selling_price numeric(14,2) not null default 0 check (selling_price >= 0),
  reorder_level numeric(14,3) not null default 0 check (reorder_level >= 0),
  status public.product_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  purchase_number text not null unique,
  supplier_id uuid references public.suppliers(id) on delete set null,
  purchase_type text not null check (purchase_type in ('local', 'china')),
  status public.purchase_status not null default 'draft',
  purchase_date date not null default current_date,
  received_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_purchase_cost numeric(14,2) not null check (unit_purchase_cost >= 0),
  allocated_import_cost numeric(14,2) not null default 0,
  landed_unit_cost numeric(14,2) generated always as (unit_purchase_cost + allocated_import_cost) stored,
  created_at timestamptz not null default now()
);

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null unique references public.purchases(id) on delete cascade,
  batch_name text not null,
  currency text not null default 'MMK',
  goods_total numeric(14,2) not null default 0,
  shared_cost_total numeric(14,2) not null default 0,
  allocation_method text not null default 'proportional_value' check (allocation_method in ('proportional_value')),
  created_at timestamptz not null default now()
);

create table public.import_expenses (
  id uuid primary key default gen_random_uuid(),
  import_batch_id uuid not null references public.import_batches(id) on delete cascade,
  expense_name text not null,
  amount numeric(14,2) not null check (amount >= 0),
  expense_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  movement_type public.stock_movement_type not null,
  quantity_delta numeric(14,3) not null check (quantity_delta <> 0),
  unit_cost numeric(14,2),
  reference_type text,
  reference_id uuid,
  reason text,
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  delivery_address text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  order_date timestamptz not null default now(),
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'unpaid',
  payment_method text,
  subtotal numeric(14,2) not null default 0,
  discount numeric(14,2) not null default 0,
  delivery_fee numeric(14,2) not null default 0,
  packaging_cost numeric(14,2) not null default 0,
  total_amount numeric(14,2) not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_selling_price numeric(14,2) not null check (unit_selling_price >= 0),
  unit_cost_snapshot numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create table public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  payment_method text,
  paid_at timestamptz not null default now(),
  reference_note text
);

create table public.packaging_materials (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  unit_cost numeric(14,2) not null default 0 check (unit_cost >= 0),
  current_stock numeric(14,3) not null default 0,
  reorder_level numeric(14,3) not null default 0,
  created_at timestamptz not null default now()
);

create table public.order_packaging (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  packaging_material_id uuid not null references public.packaging_materials(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost_snapshot numeric(14,2) not null check (unit_cost_snapshot >= 0)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  amount numeric(14,2) not null check (amount >= 0),
  expense_date date not null default current_date,
  paid_by text,
  payment_method text,
  related_order_id uuid references public.orders(id) on delete set null,
  related_purchase_id uuid references public.purchases(id) on delete set null,
  receipt_url text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.shareholders (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  ownership_percentage numeric(6,3) not null default 0 check (ownership_percentage between 0 and 100),
  profit_share_percentage numeric(6,3) not null default 0 check (profit_share_percentage between 0 and 100),
  loss_share_percentage numeric(6,3) not null default 0 check (loss_share_percentage between 0 and 100),
  responsibility_units numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  shareholder_id uuid not null references public.shareholders(id),
  amount numeric(14,2) not null check (amount > 0),
  contribution_date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create table public.business_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create index products_category_idx on public.products(category_id);
create index inventory_movements_product_created_idx on public.inventory_movements(product_id, created_at desc);
create index orders_order_date_idx on public.orders(order_date desc);
create index expenses_expense_date_idx on public.expenses(expense_date desc);
create index purchase_items_purchase_idx on public.purchase_items(purchase_id);

-- Inventory is derived from movement history, not edited directly.
create view public.inventory_balances as
select p.id as product_id, p.name as product_name, coalesce(sum(im.quantity_delta), 0) as current_stock
from public.products p
left join public.inventory_movements im on im.product_id = p.id
group by p.id, p.name;

-- Initial Paws Cloud packaging configuration. Edit in Settings when actual costs change.
insert into public.packaging_materials (name, unit_cost, current_stock) values
  ('Deli Bag 20x30', 170, 47),
  ('Deli Sticker', 167, 26),
  ('Brand Sticker', 100, 234),
  ('Repack Bag', 582, 53)
on conflict (name) do nothing;

insert into public.business_settings (key, value) values
  ('currency', '{"code":"MMK","symbol":"Ks"}'),
  ('timezone', '{"value":"Asia/Yangon"}'),
  ('default_packaging_cost_per_order', '{"amount":1019}'),
  ('import_cost_allocation', '{"method":"proportional_value"}')
on conflict (key) do nothing;

-- Apply the catalog migrations before using the Data API. The dashboard uses a
-- server-only Supabase secret key for catalog access.
