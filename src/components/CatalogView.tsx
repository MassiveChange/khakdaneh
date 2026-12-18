import {
  Download,
  ExternalLink,
  Pencil,
  Percent,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CurrencyDisplayUnit,
  Product,
  ProductCategory,
  ProductSource,
} from '../types';
import {
  formatPersianNumber,
  formatPriceDisplay,
  formatUsdDisplay,
  formatUsdtDisplay,
} from '../utils/formatters';
import { ProductThumb } from './ProductThumb';

interface CatalogViewProps {
  products: Product[];
  categories: ProductCategory[];
  selectedCategory: string;
  onSelectCategory: (categoryId: string) => void;
  currencyUnit: CurrencyDisplayUnit;
  onChangeCurrencyUnit: (unit: CurrencyDisplayUnit) => void;
  currentUsdRials: number;
  currentUsdtRials: number;
  baseline24AzarUsdRials: number;
  baseline24AzarUsdtRials: number;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, goToStore: boolean) => void;
  onEditProduct: (product: Product) => void;
  onDeleteProducts: (ids: string[]) => void;
  onOpenBulkModal: (ids: string[], mode: 'edit' | 'percent') => void;
  onQuickPriceSave: (productId: string, newRials: number) => void;
  canEdit?: boolean;
  canOperatePos?: boolean;
}

const SOURCE_LABELS: Record<ProductSource | 'all', string> = {
  all: 'همه منابع',
  pdf_24_azar: 'کاتالوگ ۲۴ آذر',
  merged: 'کاتالوگ + باسلام',
  basalam: 'فقط باسلام',
  manual: 'ثبت دستی',
};

export function CatalogView({
  products,
  categories,
  selectedCategory,
  onSelectCategory,
  currencyUnit,
  onChangeCurrencyUnit,
  currentUsdRials,
  currentUsdtRials,
  baseline24AzarUsdRials,
  baseline24AzarUsdtRials,
  onSelectProduct,
  onAddToCart,
  onEditProduct,
  onDeleteProducts,
  onOpenBulkModal,
  canEdit = true,
  canOperatePos = true,
}: CatalogViewProps) {
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<ProductSource | 'all'>('all');
  const [basalamFilter, setBasalamFilter] = useState<'all' | 'not_registered' | 'registered'>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'zero'>('all');
  const [onlyWithPhoto, setOnlyWithPhoto] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const pageSize = 50;

  useEffect(() => {
    setPage(1);
  }, [selectedCategory]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, ProductCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      counts.set(p.categoryId, (counts.get(p.categoryId) || 0) + 1);
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (sourceFilter !== 'all' && p.source !== sourceFilter) return false;
      if (basalamFilter === 'registered' && !p.basalamId) return false;
      if (basalamFilter === 'not_registered' && Boolean(p.basalamId)) return false;
      if (stockFilter === 'in_stock' && p.stock <= 0) return false;
      if (stockFilter === 'zero' && p.stock > 0) return false;
      if (onlyWithPhoto && !p.photoUrl) return false;
      if (q) {
        const hay = `${p.name} ${p.code} ${p.description} ${p.basalamId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, selectedCategory, sourceFilter, basalamFilter, stockFilter, onlyWithPhoto, search]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageProducts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, safePage]);

  const basalamLinkedCount = useMemo(
    () => products.filter((p) => Boolean(p.basalamId)).length,
    [products],
  );
  const basalamMissingCount = products.length - basalamLinkedCount;
  const pdf24AzarCount = useMemo(
    () => products.filter((p) => p.source === 'pdf_24_azar' || p.source === 'merged').length,
    [products],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = () => {
    const allPageSelected =
      pageProducts.length > 0 && pageProducts.every((p) => selectedIds.has(p.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const p of pageProducts) next.delete(p.id);
      } else {
        for (const p of pageProducts) next.add(p.id);
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds(new Set(filteredProducts.map((p) => p.id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleExportCsv = () => {
    const headers = [
      'کد کالا',
      'نام کالا',
      'دسته‌بندی',
      'موجودی',
      'قیمت فعلی (ریال)',
      'قیمت فعلی (تومان)',
      'معادل دلاری (USD)',
      'معادل تتری (USDT)',
      'مبنای ۲۴ آذر (ریال)',
      'شناسه باسلام',
    ];
    const rows = filteredProducts.map((p) => [
      p.code,
      `"${p.name.replace(/"/g, '""')}"`,
      `"${(categoryMap.get(p.categoryId)?.name || '').replace(/"/g, '""')}"`,
      p.stock,
      p.priceRials,
      Math.round(p.priceRials / 10),
      currentUsdRials > 0 ? (p.priceRials / currentUsdRials).toFixed(3) : 0,
      currentUsdtRials > 0 ? (p.priceRials / currentUsdtRials).toFixed(3) : 0,
      p.base24AzarPriceRials,
      p.basalamId || '',
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khakdaneh-products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary KPI strip */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            مدیریت محصولات و لیست فروشگاه شرکت خاک دانه
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            لیست کامل اقلام مطابق قیمت‌گذاری ۲۴ آذر ۱۴۰۵، راهنمای رنگ کاتالوگ و محصولات غرفه باسلام
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => onChangeCurrencyUnit('toman')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                currencyUnit === 'toman'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              نمایش به تومان
            </button>
            <button
              type="button"
              onClick={() => onChangeCurrencyUnit('rial')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                currencyUnit === 'rial'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              نمایش به ریال
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            <span>خروجی اکسل (CSV)</span>
          </button>
        </div>
      </div>

      {/* 4-column metric strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">کل اقلام ثبت‌شده</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(products.length)} قلم
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {formatPersianNumber(pdf24AzarCount)} قلم از گزارش ۲۴ آذر
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">متصل به غرفه باسلام</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(basalamLinkedCount)} محصول
          </div>
          <button
            type="button"
            onClick={() => {
              setBasalamFilter((prev) => (prev === 'not_registered' ? 'all' : 'not_registered'));
              setPage(1);
            }}
            className={`mt-1 cursor-pointer text-xs font-medium transition-colors ${
              basalamFilter === 'not_registered'
                ? 'text-emerald-800 underline underline-offset-2'
                : 'text-amber-700 hover:text-amber-900 hover:underline'
            }`}
          >
            {basalamFilter === 'not_registered'
              ? 'در حال نمایش ثبت‌نشده‌ها (بازگشت به همه)'
              : `${formatPersianNumber(basalamMissingCount)} محصول ثبت‌نشده در باسلام`}
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">نرخ لحظه‌ای دلار</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPriceDisplay(currentUsdRials, currencyUnit)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            مبنای ۲۴ آذر ۱۴۰۵: {formatPriceDisplay(baseline24AzarUsdRials, currencyUnit)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">نرخ لحظه‌ای تتر (USDT)</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPriceDisplay(currentUsdtRials, currencyUnit)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            مبنای ۲۴ آذر ۱۴۰۵: {formatPriceDisplay(baseline24AzarUsdtRials, currencyUnit)}
          </div>
        </div>
      </div>

      {/* PDF Color Legend interactive filter strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            راهنمای رنگ دسته‌بندی فروشگاه (مطابق فایل PDF)
          </span>
          <span className="text-xs text-slate-500">
            با کلیک روی هر رنگ لیست فروشگاه فیلتر می‌شود
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              setPage(1);
            }}
            className={`cursor-pointer whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            همه گروه‌ها ({formatPersianNumber(products.length)})
          </button>

          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            const count = categoryCounts.get(cat.id) || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategory(active ? 'all' : cat.id);
                  setPage(1);
                }}
                className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-xs border border-black/10"
                  style={{ backgroundColor: cat.hex }}
                />
                <span>{cat.name}</span>
                <span className={`tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  ({formatPersianNumber(count)})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Filters + Bulk Actions Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="جستجوی نام کالا، کد کالا (مثلاً 1-1-1-1)، توضیحات یا شناسه باسلام..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as ProductSource | 'all');
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              {(Object.keys(SOURCE_LABELS) as (ProductSource | 'all')[]).map((key) => (
                <option key={key} value={key}>
                  {SOURCE_LABELS[key]}
                </option>
              ))}
            </select>

            <select
              value={basalamFilter}
              onChange={(e) => {
                setBasalamFilter(e.target.value as 'all' | 'not_registered' | 'registered');
                setPage(1);
              }}
              aria-label="فیلتر وضعیت ثبت در باسلام"
              className={`rounded-lg border px-3 py-2 text-xs font-medium focus:border-emerald-600 focus:outline-none ${
                basalamFilter === 'not_registered'
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              <option value="all">همه وضعیت‌های باسلام</option>
              <option value="not_registered">
                ثبت‌نشده در باسلام ({formatPersianNumber(basalamMissingCount)})
              </option>
              <option value="registered">
                ثبت‌شده در باسلام ({formatPersianNumber(basalamLinkedCount)})
              </option>
            </select>

            <select
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value as 'all' | 'in_stock' | 'zero');
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              <option value="all">همه وضعیت‌های موجودی</option>
              <option value="in_stock">فقط کالاهای موجود</option>
              <option value="zero">ناموجود / صفر یا منفی</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={onlyWithPhoto}
                onChange={(e) => {
                  setOnlyWithPhoto(e.target.checked);
                  setPage(1);
                }}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
              />
              <span>فقط تصویر‌دار</span>
            </label>
          </div>
        </div>

        {/* Bulk selection bar */}
        {canEdit && selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-950">
              <span className="font-semibold">
                {formatPersianNumber(selectedIds.size)} کالا انتخاب شده است
              </span>
              {selectedIds.size < filteredProducts.length && (
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  className="cursor-pointer font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                >
                  انتخاب همه {formatPersianNumber(filteredProducts.length)} مورد فیلترشده
                </button>
              )}
              <button
                type="button"
                onClick={clearSelection}
                className="cursor-pointer text-slate-600 hover:text-slate-900"
              >
                لغو انتخاب
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenBulkModal(Array.from(selectedIds), 'percent')}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <Percent className="h-3.5 w-3.5" />
                <span>تغییر درصدی قیمت</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenBulkModal(Array.from(selectedIds), 'edit')}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>ویرایش گروهی</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProducts(Array.from(selectedIds));
                  clearSelection();
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف انتخابی</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main High-Density Product Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                {canEdit && (
                  <th className="w-10 px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={
                        pageProducts.length > 0 &&
                        pageProducts.every((p) => selectedIds.has(p.id))
                      }
                      onChange={toggleSelectPage}
                      className="h-4 w-4 cursor-pointer rounded border-slate-300 text-emerald-700"
                      aria-label="انتخاب همه اقلام صفحه"
                    />
                  </th>
                )}
                <th className="w-14 px-2 py-3 text-center">ردیف</th>
                <th className="px-3 py-3">کد کالا</th>
                <th className="min-w-[240px] px-3 py-3">نام کالا و دسته‌بندی رنگی</th>
                <th className="px-3 py-3 text-center">موجودی</th>
                <th className="px-3 py-3">قیمت فعلی ({currencyUnit === 'toman' ? 'تومان' : 'ریال'})</th>
                <th className="px-3 py-3">معادل دلاری / تتری</th>
                <th className="px-3 py-3">مبنای ۲۴ آذر</th>
                <th className="px-3 py-3">منبع / باسلام</th>
                {(canEdit || canOperatePos) && (
                  <th className="w-24 px-3 py-3 text-center">عملیات</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageProducts.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-sm text-slate-500">
                    هیچ محصولی مطابق فیلترهای انتخاب‌شده یافت نشد.
                  </td>
                </tr>
              ) : (
                pageProducts.map((product, idx) => {
                  const cat = categoryMap.get(product.categoryId);
                  const isChecked = selectedIds.has(product.id);
                  const anchorPrice =
                    product.base24AzarPriceRials > 0
                      ? product.base24AzarPriceRials
                      : product.priceRials;
                  const baseUsd =
                    baseline24AzarUsdRials > 0 && anchorPrice > 0
                      ? anchorPrice / baseline24AzarUsdRials
                      : 0;
                  const baseUsdt =
                    baseline24AzarUsdtRials > 0 && anchorPrice > 0
                      ? anchorPrice / baseline24AzarUsdtRials
                      : 0;
                  const deltaFromAzar =
                    product.base24AzarPriceRials > 0 && product.priceRials > 0
                      ? ((product.priceRials - product.base24AzarPriceRials) /
                          product.base24AzarPriceRials) *
                        100
                      : 0;

                  return (
                    <tr
                      key={product.id}
                      className={`transition-colors hover:bg-slate-50/90 ${
                        isChecked ? 'bg-emerald-50/40' : ''
                      }`}
                    >
                      {canEdit && (
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelect(product.id)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-emerald-700"
                            aria-label={`انتخاب ${product.name}`}
                          />
                        </td>
                      )}
                      <td className="tabular-nums px-2 py-2.5 text-center text-xs text-slate-500">
                        {formatPersianNumber(product.rowNumber || (safePage - 1) * pageSize + idx + 1)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span dir="ltr" className="font-mono-code inline-block text-xs text-slate-700">
                          {product.code}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <ProductThumb
                            src={product.photoUrl}
                            alt={product.name}
                            className="h-10 w-10 rounded-md"
                            iconClassName="h-4 w-4"
                          />
                          <span
                            className="h-3 w-3 shrink-0 rounded-xs border border-black/15"
                            style={{ backgroundColor: cat?.hex || '#64748B' }}
                            title={cat?.name}
                          />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectProduct(product)}
                              className="cursor-pointer text-right font-medium text-slate-900 hover:text-emerald-800 hover:underline"
                            >
                              {product.name}
                            </button>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectCategory(product.categoryId);
                                  setPage(1);
                                }}
                                className="cursor-pointer hover:text-slate-900 hover:underline"
                              >
                                {cat?.name || 'بدون دسته'}
                              </button>
                              <span aria-hidden="true">·</span>
                              <span>{product.unitLabel}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-center text-xs font-medium">
                        <span
                          className={
                            product.stock > 0
                              ? 'text-slate-800'
                              : product.stock < 0
                                ? 'text-red-600'
                                : 'text-slate-400'
                          }
                        >
                          {formatPersianNumber(product.stock)}
                        </span>
                      </td>
                      <td className="tabular-nums px-3 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {formatPriceDisplay(product.priceRials, currencyUnit)}
                        </div>
                        {Math.abs(deltaFromAzar) >= 0.1 && (
                          <div
                            className={`mt-0.5 text-[11px] font-medium ${
                              deltaFromAzar > 0 ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {deltaFromAzar > 0 ? '+' : ''}
                            {formatPersianNumber(deltaFromAzar, 1)}٪ نسبت به ۲۴ آذر
                          </div>
                        )}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-xs">
                        <div dir="ltr" className="text-right font-medium text-slate-800" title="معادل دلاری مبنای ۲۴ آذر ۱۴۰۵">
                          {formatUsdDisplay(baseUsd)}
                        </div>
                        <div dir="ltr" className="mt-0.5 text-right text-[11px] text-slate-500" title="معادل تتری مبنای ۲۴ آذر ۱۴۰۵">
                          {formatUsdtDisplay(baseUsdt)}
                        </div>
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-xs text-slate-500">
                        {formatPriceDisplay(product.base24AzarPriceRials, currencyUnit)}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <span>{SOURCE_LABELS[product.source]}</span>
                          {product.basalamUrl && (
                            <a
                              href={product.basalamUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex text-emerald-700 hover:text-emerald-900"
                              title="مشاهده در باسلام"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                        {product.basalamPriceRials ? (
                          <div className="tabular-nums mt-0.5 text-[11px] text-slate-400">
                            باسلام: {formatPriceDisplay(product.basalamPriceRials, currencyUnit)}
                          </div>
                        ) : null}
                      </td>
                      {(canEdit || canOperatePos) && (
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            {canOperatePos && (
                              <button
                                type="button"
                                onClick={() => onAddToCart(product, false)}
                                className="cursor-pointer rounded-md p-1.5 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-900"
                                title="افزودن به سبد فروشگاه"
                              >
                                <ShoppingBag className="h-4 w-4" />
                              </button>
                            )}
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onEditProduct(product)}
                                  className="cursor-pointer rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                  title="ویرایش تکی"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteProducts([product.id])}
                                  className="cursor-pointer rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                  title="حذف کالا"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <div className="tabular-nums">
            نمایش {formatPersianNumber((safePage - 1) * pageSize + (pageProducts.length ? 1 : 0))} تا{' '}
            {formatPersianNumber((safePage - 1) * pageSize + pageProducts.length)} از{' '}
            {formatPersianNumber(filteredProducts.length)} کالا
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
            >
              صفحه قبل
            </button>
            <span className="tabular-nums font-medium">
              صفحه {formatPersianNumber(safePage)} از {formatPersianNumber(totalPages)}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
            >
              صفحه بعد
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
