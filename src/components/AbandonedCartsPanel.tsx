import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Phone,
  RefreshCw,
  ShoppingBag,
  Trash2,
  UserCheck,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  AbandonedCart,
  CurrencyDisplayUnit,
  InvoiceStatus,
  Product,
  SalesInvoice,
} from '../types';
import {
  formatJalaliDateTime,
  formatPersianNumber,
  formatPriceDisplay,
} from '../utils/formatters';

interface AbandonedCartsPanelProps {
  invoices: SalesInvoice[];
  abandonedCarts: AbandonedCart[];
  products: Product[];
  currencyUnit: CurrencyDisplayUnit;
  onUpdateInvoiceStatus: (
    invoiceId: string,
    status: InvoiceStatus,
    paidAmountRials?: number,
  ) => void;
  onConvertToInvoice: (cart: AbandonedCart) => void;
  onDeleteAbandonedCart: (id: string) => void;
}

export function AbandonedCartsPanel({
  invoices,
  abandonedCarts,
  products,
  currencyUnit,
  onUpdateInvoiceStatus,
  onConvertToInvoice,
  onDeleteAbandonedCart,
}: AbandonedCartsPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<'unpaid_invoices' | 'abandoned_carts'>('unpaid_invoices');

  const unpaidInvoices = useMemo(() => {
    return invoices.filter(
      (inv) =>
        inv.status !== 'cancelled' &&
        (inv.status === 'unpaid' ||
          inv.status === 'partial' ||
          inv.status === 'awaiting_counter' ||
          inv.paidAmountRials < inv.totalRials),
    );
  }, [invoices]);

  const activeAbandonedCarts = useMemo(() => {
    return abandonedCarts.filter((c) => c.status === 'abandoned');
  }, [abandonedCarts]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            ردیابی سبدهای خرید رهاشده و فاکتورهای پرداخت‌نشده
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            مدیریت فاکتورهای صادرشده بدون تسویه کامل و سبدهای خرید نیمه‌کاره کیوسک و مشتریان
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('unpaid_invoices')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              activeSubTab === 'unpaid_invoices'
                ? 'bg-[#111C17] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            فاکتورهای پرداخت‌نشده ({formatPersianNumber(unpaidInvoices.length)})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('abandoned_carts')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              activeSubTab === 'abandoned_carts'
                ? 'bg-[#111C17] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            سبدهای رهاشده ({formatPersianNumber(activeAbandonedCarts.length)})
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: UNPAID OR PENDING INVOICES */}
      {activeSubTab === 'unpaid_invoices' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  فاکتورهای صادرشده نیازمند پیگیری مالی ({formatPersianNumber(unpaidInvoices.length)} فاکتور)
                </h2>
                <p className="text-xs text-slate-500">
                  فاکتورهایی که صادر شده یا در صف صندوق هستند اما تسویه کامل (یا کارت به کارت / درگاه) نشده‌اند.
                </p>
              </div>
            </div>
          </div>

          {unpaidInvoices.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
              هیچ فاکتور پرداخت‌نشده یا معلقی وجود ندارد. تمام فاکتورها تسویه شده‌اند.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-right text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3">شماره فاکتور</th>
                      <th className="px-4 py-3">مشتری</th>
                      <th className="px-4 py-3">موبایل</th>
                      <th className="px-4 py-3">مبلغ کل</th>
                      <th className="px-4 py-3">پرداختی</th>
                      <th className="px-4 py-3">مانده بدهی</th>
                      <th className="px-4 py-3">وضعیت</th>
                      <th className="px-4 py-3 text-center">عملیات تسویه / پیگیری</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {unpaidInvoices.map((inv) => {
                      const balanceDue = Math.max(0, inv.totalRials - inv.paidAmountRials);
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50">
                          <td dir="ltr" className="font-mono-code px-4 py-3 font-bold text-slate-800">
                            {inv.invoiceNumber}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">{inv.customerName}</td>
                          <td dir="ltr" className="font-mono-code px-4 py-3 text-right text-slate-600">
                            {inv.customerPhone}
                          </td>
                          <td className="tabular-nums px-4 py-3 font-bold text-slate-900">
                            {formatPriceDisplay(inv.totalRials, currencyUnit)}
                          </td>
                          <td className="tabular-nums px-4 py-3 font-medium text-emerald-800">
                            {formatPriceDisplay(inv.paidAmountRials, currencyUnit)}
                          </td>
                          <td className="tabular-nums px-4 py-3 font-bold text-red-700">
                            {formatPriceDisplay(balanceDue, currencyUnit)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                inv.status === 'awaiting_counter'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {inv.status === 'awaiting_counter' ? 'منتظر پرداخت در صندوق' : 'پرداخت‌نشده / ناقص'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateInvoiceStatus(inv.id, 'paid', inv.totalRials)
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-800"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>ثبت تسویه کامل</span>
                              </button>
                              <a
                                href={`tel:${inv.customerPhone}`}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Phone className="h-3.5 w-3.5 text-emerald-700" />
                                <span>تماس</span>
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: ABANDONED CARTS */}
      {activeSubTab === 'abandoned_carts' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  سبدهای خرید رهاشده و نیمه‌کاره مشتریان کیوسک ({formatPersianNumber(activeAbandonedCarts.length)})
                </h2>
                <p className="text-xs text-slate-500">
                  مشتریانی که شماره موبایل وارد کرده و کالا به سبد افزوده ولی پیش از نهایی‌شدن فاکتور از کیوسک خارج شده‌اند.
                </p>
              </div>
            </div>
          </div>

          {activeAbandonedCarts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
              هیچ سبد خرید رهاشده‌ای ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {activeAbandonedCarts.map((cart) => (
                <div key={cart.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-slate-900">
                          {cart.customerName || 'مشتری کیوسک'}
                        </div>
                        <div dir="ltr" className="font-mono-code text-xs text-slate-500">
                          {cart.customerPhone}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-semibold text-purple-800">
                        <Clock className="h-3 w-3" />
                        <span>رهاشده</span>
                      </span>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs space-y-1.5">
                      <div className="font-semibold text-slate-700">اقلام سبد خرید:</div>
                      {cart.items.map((item, idx) => {
                        const prod = products.find((p) => p.id === item.productId);
                        return (
                          <div key={idx} className="flex items-center justify-between text-slate-600">
                            <span>
                              {prod?.name || 'کالای نامشخص'} ({formatPersianNumber(item.quantity)}{' '}
                              {prod?.unitLabel || 'عدد'})
                            </span>
                            <span className="tabular-nums font-medium">
                              {formatPriceDisplay(item.quantity * item.unitPriceRials, currencyUnit)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-slate-500">آخرین فعالیت: {formatJalaliDateTime(cart.updatedAt)}</span>
                      <span className="tabular-nums font-bold text-slate-900">
                        مجموع: {formatPriceDisplay(cart.totalRials, currencyUnit)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => onDeleteAbandonedCart(cart.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-red-700 hover:bg-slate-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                    <a
                      href={`tel:${cart.customerPhone}`}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-700" />
                      <span>تماس با مشتری</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onConvertToInvoice(cart)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>تبدیل به فاکتور نهایی</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
