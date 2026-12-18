import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  Check,
  Copy,
  DollarSign,
  Download,
  Flame,
  Layers,
  Percent,
  Search,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { CurrencyDisplayUnit, Product, ProductCategory, SalesInvoice } from '../types';
import {
  formatPersianNumber,
  formatPriceDisplay,
  formatUsdDisplay,
} from '../utils/formatters';
import { getProductSalesStats } from '../utils/pricing';
import { ProductThumb } from './ProductThumb';

interface DeadStockReportProps {
  products: Product[];
  categories: ProductCategory[];
  invoices: SalesInvoice[];
  currencyUnit: CurrencyDisplayUnit;
  currentUsdRials: number;
  onApplySpecialOffer?: (productId: string, discountPct: number, label: string) => void;
}

export function DeadStockReport({
  products,
  categories,
  invoices,
  currencyUnit,
  currentUsdRials,
  onApplySpecialOffer,
}: DeadStockReportProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterType, setFilterType] = useState<'all' | 'zero_sales' | 'slow_moving'>('all');
  const [sortBy, setSortBy] = useState<'value_desc' | 'stock_desc' | 'name'>('value_desc');
  const [copiedNotification, setCopiedNotification] = useState(false);
  const [appliedProductIds, setAppliedProductIds] = useState<Set<string>>(new Set());

  const { salesByProductId } = useMemo(
    () => getProductSalesStats(products, invoices),
    [products, invoices],
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  // Compute Dead / Slow-moving stock items
  const analyzedProducts = useMemo(() => {
    return products
      .filter((p) => p.stock > 0)
      .map((p) => {
        const sales = salesByProductId.get(p.id) || { qty: 0, revenueRials: 0 };
        const lockedValueRials = p.stock * p.priceRials;
        const turnoverRatio = p.stock > 0 ? sales.qty / (p.stock + sales.qty) : 0;
        const isAbsoluteDead = sales.qty === 0;
        const isSlowMoving = !isAbsoluteDead && sales.qty <= 2 && p.stock >= 5;

        // Recommendation logic
        let recommendation = 'فروش ویژه با ۲۰٪ تخفیف برای افزایش گردش کالا';
        let suggestedDiscount = 20;
        if (lockedValueRials >= 50_000_000) {
          recommendation = 'تخفیف شگفت‌انگیز ۲۵٪ + پیشنهاد مستقیم به خریداران عمده و گلخانه‌ها';
          suggestedDiscount = 25;
        } else if (p.stock >= 20) {
          recommendation = 'پکیج تلفیقی با محصولات پرفروش (باندل هدیه) یا تخفیف ۳۰٪ خرید تعداد بالا';
          suggestedDiscount = 30;
        } else if (isAbsoluteDead) {
          recommendation = 'معرفی در کمپین مناسبتی پیش‌رو با ۱۵٪ تخفیف تشویقی';
          suggestedDiscount = 15;
        }

        return {
          product: p,
          salesQty: sales.qty,
          salesRevenueRials: sales.revenueRials,
          lockedValueRials,
          turnoverRatio,
          isAbsoluteDead,
          isSlowMoving,
          recommendation,
          suggestedDiscount,
        };
      })
      .filter((item) => {
        if (filterType === 'zero_sales') return item.isAbsoluteDead;
        if (filterType === 'slow_moving') return item.isSlowMoving;
        return item.isAbsoluteDead || item.isSlowMoving;
      });
  }, [products, salesByProductId, filterType]);

  // Overall Statistics
  const stats = useMemo(() => {
    let totalDeadUnits = 0;
    let totalLockedValueRials = 0;
    let absoluteDeadCount = 0;
    let slowCount = 0;

    const catStagnantMap = new Map<string, number>();

    for (const item of analyzedProducts) {
      totalDeadUnits += item.product.stock;
      totalLockedValueRials += item.lockedValueRials;
      if (item.isAbsoluteDead) absoluteDeadCount++;
      if (item.isSlowMoving) slowCount++;

      const catId = item.product.categoryId;
      catStagnantMap.set(catId, (catStagnantMap.get(catId) || 0) + item.lockedValueRials);
    }

    // Total active inventory value for comparison
    const totalInventoryValueRials = products.reduce(
      (sum, p) => sum + Math.max(0, p.stock) * Math.max(0, p.priceRials),
      0,
    );

    const stagnationSharePct =
      totalInventoryValueRials > 0 ? (totalLockedValueRials / totalInventoryValueRials) * 100 : 0;

    let topStagnantCatName = '—';
    let maxCatVal = 0;
    for (const [catId, val] of catStagnantMap.entries()) {
      if (val > maxCatVal) {
        maxCatVal = val;
        topStagnantCatName = categoryMap.get(catId)?.name || 'سایر';
      }
    }

    const totalUsdValue = currentUsdRials > 0 ? totalLockedValueRials / currentUsdRials : 0;

    return {
      count: analyzedProducts.length,
      absoluteDeadCount,
      slowCount,
      totalDeadUnits,
      totalLockedValueRials,
      totalUsdValue,
      stagnationSharePct,
      topStagnantCatName,
    };
  }, [analyzedProducts, products, categoryMap, currentUsdRials]);

  // Filtered & Sorted products
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analyzedProducts
      .filter((item) => {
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
        if (sortBy === 'value_desc') {
          return b.lockedValueRials - a.lockedValueRials;
        }
        if (sortBy === 'stock_desc') {
          return b.product.stock - a.product.stock;
        }
        return a.product.name.localeCompare(b.product.name, 'fa');
      });
  }, [analyzedProducts, selectedCategory, search, sortBy]);

  const handleApplyDiscount = (item: (typeof analyzedProducts)[0]) => {
    if (onApplySpecialOffer) {
      onApplySpecialOffer(
        item.product.id,
        item.suggestedDiscount,
        `فروش ویژه تخلیه انبار (${formatPersianNumber(item.suggestedDiscount)}٪)`,
      );
      setAppliedProductIds((prev) => new Set(prev).add(item.product.id));
    }
  };

  const handleCopySummary = () => {
    const lines = [
      `📊 خلاصه گزارش کالاهای رسوب‌کرده و راکد شرکت خاک دانه`,
      `• تعداد اقلام راکد: ${formatPersianNumber(stats.count)} قلم (${formatPersianNumber(stats.totalDeadUnits)} واحد)`,
      `• کل سرمایه بلوکه‌شده در انبار: ${formatPriceDisplay(stats.totalLockedValueRials, currencyUnit)}`,
      `• سهم از کل ارزش موجودی انبار: ${formatPersianNumber(stats.stagnationSharePct, 1)}٪`,
      `• دسته‌بندی با بیشترین انباشتگی: ${stats.topStagnantCatName}`,
      '',
      'لیست ۵ قلم عمده با بیشترین قفل سرمایه:',
      ...filteredProducts.slice(0, 5).map((item, idx) => {
        return `${idx + 1}. ${item.product.name} (کد: ${item.product.code}) - موجودی: ${formatPersianNumber(item.product.stock)} - ارزش: ${formatPriceDisplay(item.lockedValueRials, currencyUnit)}`;
      }),
    ];

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>اقلام راکد و رسوب‌کرده</span>
            <Archive className="h-4 w-4 text-amber-600" />
          </div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-amber-700">
            {formatPersianNumber(stats.count)} قلم کالا
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {formatPersianNumber(stats.absoluteDeadCount)} قلم با فروش صفر ·{' '}
            {formatPersianNumber(stats.slowCount)} قلم کم‌گردش
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>کل سرمایه بلوکه‌شده در انبار</span>
            <DollarSign className="h-4 w-4 text-red-600" />
          </div>
          <div className="tabular-nums mt-1.5 text-xl font-bold text-red-700">
            {formatPriceDisplay(stats.totalLockedValueRials, currencyUnit)}
          </div>
          <div dir="ltr" className="tabular-nums mt-1 text-right text-[11px] font-semibold text-slate-600">
            معادل دلاری: {formatUsdDisplay(stats.totalUsdValue)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>سهم از کل ارزش ریالی انبار</span>
            <Percent className="h-4 w-4 text-slate-600" />
          </div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(stats.stagnationSharePct, 1)}٪
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            مجموع {formatPersianNumber(stats.totalDeadUnits)} عدد کالا فاقد گردش روان
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>بیشترین رسوب در دسته‌بندی</span>
            <Layers className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="truncate mt-1.5 text-base font-bold text-slate-900">
            {stats.topStagnantCatName}
          </div>
          <div className="mt-1 text-[11px] text-emerald-800">
            اولویت در اعمال حراج یا بسته‌بندی تلفیقی
          </div>
        </div>
      </div>

      {/* Advisory Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
        <div className="text-xs text-amber-900 space-y-1">
          <span className="font-bold">تحلیل هوشمند انبارداری و جریان وجوه نقد:</span>
          <p className="leading-relaxed">
            کالاهای رسوب‌شده سرمایه در گردش مجموعه را بلوکه کرده و با در نظر گرفتن تورم ریال و هزینه انبارداری، هر ماه مشمول زیان فرصت می‌شوند.
            با اعمال فروش ویژه با ۲۰ الی ۳۰ درصد تخفیف یا تعریف کدهای تخفیف مناسبتی، می‌توانید این سرمایه را نقد و به خرید اقلام پرتقاضا تبدیل نمایید.
          </p>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام یا کد کالا..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pr-8 pl-3 text-xs"
            />
          </div>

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

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">همه اقلام راکد و کم‌گردش</option>
            <option value="zero_sales">فقط رسوب مطلق (فروش صفر)</option>
            <option value="slow_moving">فقط کالاهای کم‌گردش</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="value_desc">بیشترین ارزش سرمایه بلوکه‌شده</option>
            <option value="stock_desc">بیشترین موجودی انبار</option>
            <option value="name">نام کالا (الفبا)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          {copiedNotification ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span className="text-emerald-700 font-bold">کپی شد!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-slate-500" />
              <span>کپی خلاصه گزارش</span>
            </>
          )}
        </button>
      </div>

      {/* Main Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex items-center justify-between">
          <div className="text-sm font-bold text-slate-900">
            فهرست کالاهای رسوب‌شده و راکد ({formatPersianNumber(filteredProducts.length)} قلم)
          </div>
          <span className="text-xs text-slate-500">
            مرتب‌شده بر اساس {sortBy === 'value_desc' ? 'بیشترین سرمایه بلوکه' : 'تعداد موجودی'}
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            هیچ کالای رسوب‌کرده‌ای با این مشخصات یافت نشد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">تصویر و کد</th>
                  <th className="px-4 py-3">نام محصول</th>
                  <th className="px-4 py-3">دسته‌بندی</th>
                  <th className="px-4 py-3">موجودی راکد</th>
                  <th className="px-4 py-3">قیمت واحد</th>
                  <th className="px-4 py-3">ارزش سرمایه بلوکه</th>
                  <th className="px-4 py-3">فروش ثبت‌شده</th>
                  <th className="px-4 py-3">راهکار هوشمند خروج از رسوب</th>
                  {onApplySpecialOffer && <th className="px-4 py-3 text-center">اقدام</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((item) => {
                  const cat = categoryMap.get(item.product.categoryId);
                  const isApplied = appliedProductIds.has(item.product.id);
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
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {item.product.name}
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
                      <td className="tabular-nums px-4 py-3 font-bold text-amber-700">
                        {formatPersianNumber(item.product.stock)} {item.product.unitLabel || 'عدد'}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-slate-700">
                        {formatPriceDisplay(item.product.priceRials, currencyUnit)}
                      </td>
                      <td className="tabular-nums px-4 py-3 font-bold text-red-700">
                        {formatPriceDisplay(item.lockedValueRials, currencyUnit)}
                      </td>
                      <td className="px-4 py-3">
                        {item.salesQty === 0 ? (
                          <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                            فروش صفر
                          </span>
                        ) : (
                          <span className="tabular-nums text-slate-600 font-medium">
                            {formatPersianNumber(item.salesQty)} عدد
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Sparkles className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          <span className="text-[11px]">{item.recommendation}</span>
                        </div>
                      </td>
                      {onApplySpecialOffer && (
                        <td className="px-4 py-3 text-center">
                          {isApplied ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <Check className="h-3.5 w-3.5" />
                              <span>فروش ویژه شد</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleApplyDiscount(item)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-amber-700 shadow-xs"
                            >
                              <Percent className="h-3 w-3" />
                              <span>تخفیف {formatPersianNumber(item.suggestedDiscount)}٪</span>
                            </button>
                          )}
                        </td>
                      )}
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
