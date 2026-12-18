import { Percent, SlidersHorizontal, X } from 'lucide-react';
import React, { useState } from 'react';
import { CurrencyDisplayUnit, Product, ProductCategory } from '../types';
import { roundToCleanPriceRials } from '../utils/catalogBuilder';
import { formatPersianNumber, formatPriceDisplay, toEnglishDigits } from '../utils/formatters';

interface BulkActionModalProps {
  isOpen: boolean;
  initialMode: 'edit' | 'percent';
  selectedProducts: Product[];
  categories: ProductCategory[];
  currencyUnit: CurrencyDisplayUnit;
  onClose: () => void;
  onApplyBulkEdit: (payload: {
    categoryId?: string;
    stockDelta?: number;
    setStock?: number;
    currencyIndexed?: boolean;
    unitLabel?: string;
    discountPercent?: number;
    discountLabel?: string;
    isSpecialOffer?: boolean;
  }) => void;
  onApplyPercentage: (payload: {
    percent: number;
    roundPrices: boolean;
    onlyZeroExcluded: boolean;
  }) => void;
}

export function BulkActionModal({
  isOpen,
  initialMode,
  selectedProducts,
  categories,
  currencyUnit,
  onClose,
  onApplyBulkEdit,
  onApplyPercentage,
}: BulkActionModalProps) {
  const [mode, setMode] = useState<'edit' | 'percent'>(initialMode);
  const [direction, setDirection] = useState<'increase' | 'decrease'>('increase');
  const [percentInput, setPercentInput] = useState('10');
  const [roundPrices, setRoundPrices] = useState(true);
  const [onlyZeroExcluded, setOnlyZeroExcluded] = useState(true);

  const [categoryId, setCategoryId] = useState<string>('');
  const [stockMode, setStockMode] = useState<'keep' | 'set' | 'delta'>('keep');
  const [stockVal, setStockVal] = useState('0');
  const [currencyIdxMode, setCurrencyIdxMode] = useState<'keep' | 'yes' | 'no'>('keep');
  const [unitLabel, setUnitLabel] = useState('');
  const [discountMode, setDiscountMode] = useState<'keep' | 'set' | 'clear'>('keep');
  const [bulkDiscountPct, setBulkDiscountPct] = useState('15');
  const [bulkDiscountLabel, setBulkDiscountLabel] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const rawPercent = Math.abs(
    Number(toEnglishDigits(percentInput).replace(/[,،\s]/g, '')) || 0,
  );
  const signedPercent = direction === 'increase' ? rawPercent : -rawPercent;

  const computeNewPrice = (oldRials: number) => {
    if (onlyZeroExcluded && oldRials <= 0) return oldRials;
    const raw = oldRials * (1 + signedPercent / 100);
    return roundPrices ? roundToCleanPriceRials(raw) : Math.max(0, Math.round(raw));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'percent') {
      if (rawPercent <= 0) return;
      onApplyPercentage({
        percent: signedPercent,
        roundPrices,
        onlyZeroExcluded,
      });
    } else {
      const parsedStock = Number(toEnglishDigits(stockVal).replace(/[,،\s]/g, ''));
      const parsedDiscount = Math.min(
        90,
        Math.max(1, Math.round(Number(toEnglishDigits(bulkDiscountPct).replace(/[,،\s]/g, '')) || 15)),
      );
      onApplyBulkEdit({
        categoryId: categoryId || undefined,
        setStock:
          stockMode === 'set' && Number.isFinite(parsedStock) ? parsedStock : undefined,
        stockDelta:
          stockMode === 'delta' && Number.isFinite(parsedStock) ? parsedStock : undefined,
        currencyIndexed:
          currencyIdxMode === 'keep' ? undefined : currencyIdxMode === 'yes',
        unitLabel: unitLabel.trim() || undefined,
        discountPercent:
          discountMode === 'set' ? parsedDiscount : discountMode === 'clear' ? 0 : undefined,
        discountLabel:
          discountMode === 'set' ? bulkDiscountLabel.trim() || 'فروش ویژه' : undefined,
        isSpecialOffer:
          discountMode === 'set' ? true : discountMode === 'clear' ? false : undefined,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              عملیات دسته‌جمعی ({formatPersianNumber(selectedProducts.length)} کالای انتخاب‌شده)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              تغییرات قبل از ثبت نهایی قابل پیش‌نمایش بوده و در تاریخچه قیمت‌ها ثبت می‌شوند.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('percent')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors ${
              mode === 'percent'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Percent className="h-3.5 w-3.5" />
            <span>افزایش / کاهش درصدی قیمت</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors ${
              mode === 'edit'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>ویرایش گروهی مشخصات</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'percent' ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    نوع تغییر قیمت
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDirection('increase')}
                      className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        direction === 'increase'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      افزایش قیمت (+)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDirection('decrease')}
                      className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        direction === 'decrease'
                          ? 'border-red-600 bg-red-50 text-red-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      کاهش قیمت (-)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    درصد تغییر (%)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={percentInput}
                    onChange={(e) => setPercentInput(e.target.value)}
                    className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                    placeholder="10"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={roundPrices}
                    onChange={(e) => setRoundPrices(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>رند کردن هوشمند قیمت‌های جدید</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={onlyZeroExcluded}
                    onChange={(e) => setOnlyZeroExcluded(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>
                    صرف‌نظر از اقلام بدون قیمت (۰ {currencyUnit === 'toman' ? 'تومان' : 'ریال'})
                  </span>
                </label>
              </div>

              <div className="rounded-lg border border-slate-200">
                <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
                  پیش‌نمایش ۵ قلم اول از انتخاب شما
                </div>
                <div className="divide-y divide-slate-100">
                  {selectedProducts.slice(0, 5).map((p) => {
                    const nextRials = computeNewPrice(p.priceRials);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                      >
                        <span className="truncate font-medium text-slate-800">{p.name}</span>
                        <div className="flex shrink-0 items-center gap-2 tabular-nums">
                          <span className="text-slate-400 line-through">
                            {formatPriceDisplay(p.priceRials, currencyUnit)}
                          </span>
                          <span className="font-semibold text-emerald-700">
                            {formatPriceDisplay(nextRials, currencyUnit)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  تغییر دسته‌بندی رنگی (اختیاری)
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="">بدون تغییر دسته‌بندی</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    وضعیت موجودی
                  </label>
                  <select
                    value={stockMode}
                    onChange={(e) => setStockMode(e.target.value as 'keep' | 'set' | 'delta')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="keep">بدون تغییر موجودی</option>
                    <option value="set">تنظیم مقدار ثابت جدید</option>
                    <option value="delta">افزایش / کاهش تعداد موجودی</option>
                  </select>
                </div>

                {stockMode !== 'keep' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      {stockMode === 'set' ? 'موجودی جدید' : 'تغییر (+/-)'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={stockVal}
                      onChange={(e) => setStockVal(e.target.value)}
                      className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    تبعیت از پیشنهاد نرخ ارز
                  </label>
                  <select
                    value={currencyIdxMode}
                    onChange={(e) =>
                      setCurrencyIdxMode(e.target.value as 'keep' | 'yes' | 'no')
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="keep">بدون تغییر</option>
                    <option value="yes">مشمول تعدیل دلاری/تتری شود</option>
                    <option value="no">مستثنی از تعدیل ارزی شود</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    تغییر واحد شمارش (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="مثال: بسته، ۱ لیتر، فله"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-slate-900">تخفیف گروهی و فروش ویژه</div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <select
                    value={discountMode}
                    onChange={(e) => setDiscountMode(e.target.value as 'keep' | 'set' | 'clear')}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value="keep">بدون تغییر تخفیف</option>
                    <option value="set">اعمال تخفیف و فروش ویژه</option>
                    <option value="clear">لغو تخفیف و فروش ویژه</option>
                  </select>
                  {discountMode === 'set' && (
                    <>
                      <input
                        type="text"
                        dir="ltr"
                        value={bulkDiscountPct}
                        onChange={(e) => setBulkDiscountPct(toEnglishDigits(e.target.value))}
                        placeholder="درصد تخفیف (مثلا 15)"
                        className="tabular-nums rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs"
                      />
                      <input
                        type="text"
                        value={bulkDiscountLabel}
                        onChange={(e) => setBulkDiscountLabel(e.target.value)}
                        placeholder="عنوان (مثال: فروش ویژه یلدا)"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              اعمال روی {formatPersianNumber(selectedProducts.length)} کالا
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
