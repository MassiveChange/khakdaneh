import {
  AlertCircle,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  Download,
  PackagePlus,
  Printer,
  Search,
  Send,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  CurrencyDisplayUnit,
  Product,
  ProductCategory,
  SalesInvoice,
  SupplierPurchase,
} from '../types';
import {
  formatJalaliDateOnly,
  formatPersianNumber,
  formatPriceDisplay,
  formatUsdDisplay,
} from '../utils/formatters';
import { getProductSalesStats } from '../utils/pricing';
import { ProductThumb } from './ProductThumb';

interface RestockReportProps {
  products: Product[];
  categories: ProductCategory[];
  invoices: SalesInvoice[];
  purchases?: SupplierPurchase[];
  currencyUnit: CurrencyDisplayUnit;
  currentUsdRials: number;
}

export function RestockReport({
  products,
  categories,
  invoices,
  purchases = [],
  currencyUnit,
  currentUsdRials,
}: RestockReportProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | 'critical' | 'warning'>('all');
  const [safetyBatchMultiplier, setSafetyBatchMultiplier] = useState<number>(1);
  const [copiedNotification, setCopiedNotification] = useState(false);

  const { salesByProductId, bestSellerIds } = useMemo(
    () => getProductSalesStats(products, invoices),
    [products, invoices],
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  // Analyze all products that require replenishment
  const restockItems = useMemo(() => {
    return products
      .map((p) => {
        const sales = salesByProductId.get(p.id) || { qty: 0, revenueRials: 0 };
        const isBestSeller = bestSellerIds.has(p.id);
        const isOutOfStock = p.stock <= 0;
        const isLowStock = p.stock > 0 && p.stock <= 5;
        const isDepletedBestSeller = isBestSeller && p.stock < 10;

        const needsRestock = isOutOfStock || isLowStock || isDepletedBestSeller;
        if (!needsRestock) return null;

        // Calculate suggested order quantity
        // Base safety batch is between 10 to 30 based on velocity
        const baseDemand = Math.max(10, Math.ceil((sales.qty || 5) * 1.5));
        const deficit = p.stock < 0 ? Math.abs(p.stock) : 0;
        const rawSuggested = deficit + Math.max(8, baseDemand - Math.max(0, p.stock));
        const suggestedQty = Math.round(rawSuggested * safetyBatchMultiplier);

        // Estimate wholesale cost (~70% of retail price)
        const estUnitCostRials = Math.round(p.priceRials * 0.7);
        const estTotalCostRials = suggestedQty * estUnitCostRials;

        // Urgency
        const urgency: 'critical' | 'warning' = isOutOfStock ? 'critical' : 'warning';

        return {
          product: p,
          salesQty: sales.qty,
          isBestSeller,
          isOutOfStock,
          urgency,
          suggestedQty,
          estUnitCostRials,
          estTotalCostRials,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [products, salesByProductId, bestSellerIds, safetyBatchMultiplier]);

  // Overall Statistics
  const stats = useMemo(() => {
    let totalItemsToBuy = 0;
    let totalUnitsToOrder = 0;
    let totalEstBudgetRials = 0;
    let criticalCount = 0;
    let warningCount = 0;

    for (const item of restockItems) {
      totalItemsToBuy++;
      totalUnitsToOrder += item.suggestedQty;
      totalEstBudgetRials += item.estTotalCostRials;
      if (item.urgency === 'critical') criticalCount++;
      else warningCount++;
    }

    const totalEstBudgetUsd = currentUsdRials > 0 ? totalEstBudgetRials / currentUsdRials : 0;

    return {
      totalItemsToBuy,
      totalUnitsToOrder,
      totalEstBudgetRials,
      totalEstBudgetUsd,
      criticalCount,
      warningCount,
    };
  }, [restockItems, currentUsdRials]);

  // Filtered Items
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return restockItems
      .filter((item) => {
        if (urgencyFilter !== 'all' && item.urgency !== urgencyFilter) {
          return false;
        }
        if (selectedCategory !== 'all' && item.product.categoryId !== selectedCategory) {
          return false;
        }
        if (q) {
          const matchCode = item.product.code.toLowerCase().includes(q);
          const matchName = item.product.name.toLowerCase().includes(q);
          if (!matchCode && !matchName) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Critical first, then by highest total cost
        if (a.urgency !== b.urgency) {
          return a.urgency === 'critical' ? -1 : 1;
        }
        return b.estTotalCostRials - a.estTotalCostRials;
      });
  }, [restockItems, urgencyFilter, selectedCategory, search]);

  const handleCopyPurchaseOrder = () => {
    const dateToday = formatJalaliDateOnly(new Date().toISOString());
    const header = [
      `📋 پیش‌نویس سفارش خرید و شارژ انبار شرکت خاک دانه`,
      `تاریخ تنظیم: ${dateToday}`,
      `تعداد اقلام سفارشی: ${formatPersianNumber(filteredItems.length)} قلم (${formatPersianNumber(filteredItems.reduce((s, i) => s + i.suggestedQty, 0))} واحد)`,
      `برآورد کل بودجه تامین: ${formatPriceDisplay(filteredItems.reduce((s, i) => s + i.estTotalCostRials, 0), currencyUnit)}`,
      '----------------------------------------',
      'لیست اقلام درخواستی:',
    ];

    const lines = filteredItems.map((item, idx) => {
      const cat = categoryMap.get(item.product.categoryId)?.name || '';
      return `${idx + 1}. [${item.product.code}] ${item.product.name} (${cat}) - تعداد سفارش: ${formatPersianNumber(item.suggestedQty)} ${item.product.unitLabel || 'عدد'} ${item.isOutOfStock ? '🔴 (کسری فوری)' : ''}`;
    });

    const footer = [
      '----------------------------------------',
      'لطفاً پیش‌فاکتور رسمی و زمان تحویل بار را اعلام فرمایید.',
      'واحد تدارکات و بازرگانی خاک دانه',
    ];

    const fullText = [...header, ...lines, ...footer].join('\n');
    navigator.clipboard.writeText(fullText);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>کل اقلام نیازمند شارژ انبار</span>
            <ShoppingCart className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(stats.totalItemsToBuy)} قلم کالا
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            مجموعاً {formatPersianNumber(stats.totalUnitsToOrder)} واحد کالا
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>اقلام با کسری بحرانی و ناموجود</span>
            <AlertCircle className="h-4 w-4 text-red-600" />
          </div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-red-700">
            {formatPersianNumber(stats.criticalCount)} قلم
          </div>
          <div className="mt-1 text-[11px] text-red-600">
            موجودی صفر یا منفی (نیازمند خرید اضطراری)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>برآورد بودجه خرید تامین</span>
            <DollarSign className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="tabular-nums mt-1.5 text-xl font-bold text-emerald-800">
            {formatPriceDisplay(stats.totalEstBudgetRials, currencyUnit)}
          </div>
          <div dir="ltr" className="tabular-nums mt-1 text-right text-[11px] font-semibold text-slate-600">
            معادل دلاری: {formatUsdDisplay(stats.totalEstBudgetUsd)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>وضعیت هشدار موجودی</span>
            <Truck className="h-4 w-4 text-amber-600" />
          </div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-amber-700">
            {formatPersianNumber(stats.warningCount)} قلم
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            موجودی رو به اتمام (کمتر از ۵ عدد)
          </div>
        </div>
      </div>

      {/* Control & Batch Multiplier Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی کد یا نام کالا..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pr-8 pl-3 text-xs"
            />
          </div>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">همه اولویت‌ها ({formatPersianNumber(restockItems.length)})</option>
            <option value="critical">فقط کسری بحرانی و ناموجود ({formatPersianNumber(stats.criticalCount)})</option>
            <option value="warning">فقط رو به اتمام ({formatPersianNumber(stats.warningCount)})</option>
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">همه دسته‌بندی‌ها</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Safety Stock Horizon */}
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
            <span className="text-slate-500">حجم شارژ:</span>
            <select
              value={safetyBatchMultiplier}
              onChange={(e) => setSafetyBatchMultiplier(Number(e.target.value))}
              className="cursor-pointer bg-transparent font-bold text-slate-800 border-none outline-hidden"
            >
              <option value={1}>حجم استاندارد (۱ ماه)</option>
              <option value={1.5}>شارژ فصلی (۱.۵ برابر)</option>
              <option value={2}>شارژ حداکثری (۲ برابر)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPurchaseOrder}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 shadow-xs"
          >
            {copiedNotification ? (
              <>
                <Check className="h-3.5 w-3.5 text-white" />
                <span>متن سفارش کپی شد!</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5 text-white" />
                <span>کپی متن سفارش (ارسال در پیام‌رسان)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex items-center justify-between">
          <div className="text-sm font-bold text-slate-900">
            لیست کالاهای نیازمند خرید برای انبار ({formatPersianNumber(filteredItems.length)} قلم)
          </div>
          <span className="text-xs text-slate-500">
            برآورد بودجه کل این لیست: {formatPriceDisplay(filteredItems.reduce((s, i) => s + i.estTotalCostRials, 0), currencyUnit)}
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            موجودی تمامی اقلام در وضعیت مطلوب قرار دارد و نیاز به خرید فوری نیست.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">تصویر و کد</th>
                  <th className="px-4 py-3">نام کالا</th>
                  <th className="px-4 py-3">دسته‌بندی</th>
                  <th className="px-4 py-3">موجودی فعلی</th>
                  <th className="px-4 py-3">اولویت تامین</th>
                  <th className="px-4 py-3">تعداد سفارش پیشنهادی</th>
                  <th className="px-4 py-3">برآورد بهای خرید واحد</th>
                  <th className="px-4 py-3">برآورد کل هزینه خرید</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const cat = categoryMap.get(item.product.categoryId);
                  return (
                    <tr key={item.product.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <ProductThumb
                            src={item.product.photoUrl}
                            alt={item.product.name}
                            code={item.product.code}
                            className="h-10 w-10 rounded-lg"
                          />
                          <span dir="ltr" className="font-mono-code text-[11px] text-slate-500">
                            {item.product.code}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{item.product.name}</div>
                        {item.isBestSeller && (
                          <span className="mt-0.5 inline-block text-[10px] font-bold text-amber-700">
                            ★ کالای پرفروش
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {cat ? (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                            style={{
                              backgroundColor: `${cat.hex}18`,
                              color: cat.hex,
                            }}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: cat.hex }}
                            />
                            <span>{cat.name}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3 font-bold">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] ${
                            item.product.stock <= 0
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {formatPersianNumber(item.product.stock)} {item.product.unitLabel || 'عدد'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {item.urgency === 'critical' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" />
                            <span>کسری بحرانی</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            <span>هشدار اتمام</span>
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3 font-bold text-emerald-800 text-sm">
                        +{formatPersianNumber(item.suggestedQty)} {item.product.unitLabel || 'عدد'}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-slate-600">
                        {formatPriceDisplay(item.estUnitCostRials, currencyUnit)}
                      </td>
                      <td className="tabular-nums px-4 py-3 font-bold text-slate-900">
                        {formatPriceDisplay(item.estTotalCostRials, currencyUnit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
