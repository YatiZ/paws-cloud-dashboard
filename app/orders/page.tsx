"use client";

import { useState } from "react";
import { Badge, card, control, Empty, ErrorMessage, Field, formActions, Heading, Pagination, primary, secondary, Skeleton, Table } from "@/components/catalog/shared";
import { FormDialog } from "@/components/ui/dialogs";
import { useLanguage } from "@/components/language-provider";
import { paymentMethodSchema, type OrderRow, type PaymentMethod } from "@/lib/catalog/model";
import { useCatalog, useCatalogMutation } from "@/lib/catalog/queries";
import type { Message } from "@/lib/i18n/messages";

const deliveryLabels = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURNED: "Returned",
} as const satisfies Record<OrderRow["status"], Message>;

const paymentLabels = {
  UNPAID: "Not marked paid",
  PARTIAL: "Partially paid",
  PAID: "Paid",
} as const satisfies Record<OrderRow["payment_status"], Message>;

const paymentMethodLabels = {
  KPAY: "KPay",
  AYA_PAY: "AYA Pay",
  COD: "Cash on delivery",
} as const satisfies Record<PaymentMethod, string>;

function paymentMethodLabel(method: string) {
  const parsed = paymentMethodSchema.safeParse(method);
  return parsed.success ? paymentMethodLabels[parsed.data] : method;
}

function PaymentDialog({ order, onClose }: { order: OrderRow; onClose: () => void }) {
  const { t, message, money } = useLanguage();
  const existingMethod = paymentMethodSchema.safeParse(order.payment_method);
  const [method, setMethod] = useState<PaymentMethod | "">(existingMethod.success ? existingMethod.data : "");
  const save = useCatalogMutation(t("Payment details saved."), onClose);

  function submit(received: boolean) {
    if (method && !save.isPending) save.mutate({ action: "saveOrderPayment", id: order.id, method, received });
  }

  return (
    <FormDialog title={t("Payment for invoice {invoice}", { invoice: `#${order.order_number}` })}
      description={t("Save the chosen method now, and record the balance only after you receive the money.")}
      onClose={onClose} pending={save.isPending}>
      <div className="mt-4 space-y-4">
        <p className="text-sm font-semibold text-slate-800">{t("Order total")} · {money(order.total_amount)}</p>
        <Field label={t("Payment method")}>
          <select className={control} value={method} disabled={save.isPending} onChange={(event) => {
            const selected = paymentMethodSchema.safeParse(event.target.value);
            setMethod(selected.success ? selected.data : "");
          }}>
            <option value="">{t("Choose a supported payment method.")}</option>
            {paymentMethodSchema.options.map((option) => (
              <option key={option} value={option}>{message(paymentMethodLabels[option])}</option>
            ))}
          </select>
        </Field>
        {save.error && <ErrorMessage message={save.error.message} />}
        <div className={formActions}>
          <button type="button" className={secondary} disabled={save.isPending} onClick={onClose}>{t("Cancel")}</button>
          <button type="button" className={secondary} disabled={!method || save.isPending} onClick={() => submit(false)}>
            {t("Save payment method")}
          </button>
          <button type="button" className={primary} disabled={!method || save.isPending} onClick={() => submit(true)}>
            {save.isPending ? t("Saving…") : t("Record balance received")}
          </button>
        </div>
      </div>
    </FormDialog>
  );
}

export default function OrdersPage() {
  const { t, message, money, units, displayCalendarDate } = useLanguage();
  const [page, setPage] = useState(1);
  const [paymentOrder, setPaymentOrder] = useState<OrderRow | null>(null);
  const orders = useCatalog({ view: "orders", page });

  return (
    <div className="space-y-6">
      <Heading title={t("Orders & Sales")} description={t("View recorded invoices, line items, and payment and delivery statuses.")} />
      {orders.error && <ErrorMessage message={orders.error.message} retry={() => orders.refetch()} />}
      <section className={card} aria-label={t("Order list")}>
        {orders.isPending && <Skeleton />}
        {orders.data && <>
          {orders.data.rows.length ? (
            <Table name={t("Order list")} headers={[
              t("Invoice"), t("Order date"), t("Customer name"), t("Contact number"), t("Delivery address"), t("Items"), t("Discount"), t("Order total"), t("Payment"), t("Delivery status"),
            ]}>
              {orders.data.rows.map((order) => (
                <tr key={order.id}>
                  <td className="font-semibold">#{order.order_number}</td>
                  <td className="whitespace-nowrap">{displayCalendarDate(order.order_date)}</td>
                  <td className="min-w-36 font-medium">{order.customer?.name || "—"}</td>
                  <td className="whitespace-nowrap tabular-nums">{order.customer?.phone || "—"}</td>
                  <td className="w-60 min-w-44 whitespace-pre-wrap break-words">{order.delivery_address || order.customer?.address || "—"}</td>
                  <td>
                    <ul className="min-w-48 space-y-2">
                      {order.items.map((item) => (
                        <li className="flex flex-wrap items-baseline justify-between gap-x-4" key={item.id}>
                          <span>{item.product_name} × {units(item.quantity)}</span>
                          <span className="whitespace-nowrap tabular-nums">{money(item.subtotal)}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="whitespace-nowrap tabular-nums">{money(order.discount)}</td>
                  <td className="whitespace-nowrap font-semibold tabular-nums">{money(order.total_amount)}</td>
                  <td>
                    <Badge tone={order.payment_status === "PAID" ? "green" : "neutral"}>{t(paymentLabels[order.payment_status])}</Badge>
                    {order.payment_method && (
                      <p className="mt-1 text-xs text-slate-500">{message(paymentMethodLabel(order.payment_method))}</p>
                    )}
                    {order.payment_status !== "PAID" && order.status !== "CANCELLED" && order.status !== "RETURNED" && (
                      <button type="button" className={`${secondary} mt-2`} onClick={() => setPaymentOrder(order)}>
                        {t("Manage payment")}
                      </button>
                    )}
                  </td>
                  <td><Badge tone={order.status === "DELIVERED" ? "green" : "neutral"}>{t(deliveryLabels[order.status])}</Badge></td>
                </tr>
              ))}
            </Table>
          ) : <Empty title={t("No orders recorded yet")} />}
          <Pagination page={page} total={orders.data.total} onPage={setPage} />
        </>}
      </section>
      {paymentOrder && <PaymentDialog order={paymentOrder} onClose={() => setPaymentOrder(null)} />}
    </div>
  );
}
