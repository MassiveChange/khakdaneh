import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { CurrencyDisplayUnit, Product, ProductCategory } from '../types';
import { formatUsdDisplay, formatUsdtDisplay, toEnglishDigits } from '../utils/formatters';

interface ProductEditModalProps {
  isOpen: boolean;
  product: Product | null;
  categories: ProductCategory[];
  currencyUnit: CurrencyDisplayUnit;
  currentUsdRials: number;
  currentUsdtRials: number;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    code: string;
    name: string;
    categoryId: string;
    stock: number;
    priceRials: number;
    unitLabel: string;
    description: string;
    currencyIndexed: boolean;
    discountPercent?: number;
    discountLabel?: string;
    isSpecialOffer?: boolean;
    isBestSellerOverride?: boolean;
  }) => void;
}

export function ProductEditModal({
  isOpen,
  product,
  categories,
  currencyUnit,
  currentUsdRials,
  currentUsdtRials,
  onClose,
  onSave,
}: ProductEditModalProps) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-composts');
  const [stock, setStock] = useState('0');
  const [priceInput, setPriceInput] = useState('0');
  const [unitLabel, setUnitLabel] = useState('بسته');
  const [description, setDescription] = useState('');
  const [currencyIndexed, setCurrencyIndexed] = useState(true);
  const [discountPercentInput, setDiscountPercentInput] = useState('0');
  const [discountLabel, setDiscountLabel] = useState('');
  const [isSpecialOffer, setIsSpecialOffer] = useState(false);
  const [isBestSellerOverride, setIsBestSellerOverride] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (product) {
      setCode(product.code);
      setName(product.name);
      setCategoryId(product.categoryId);
      setStock(String(product.stock));
      const displayVal =
        currencyUnit === 'toman' ? Math.round(product.priceRials / 10) : product.priceRials;
      setPriceInput(String(displayVal));
      setUnitLabel(product.unitLabel || 'بسته');
      setDescription(product.description || '');
      setCurrencyIndexed(product.currencyIndexed);
      setDiscountPercentInput(String(product.discountPercent || 0));
      setDiscountLabel(product.discountLabel || '');
      setIsSpecialOffer(Boolean(product.isSpecialOffer));
      setIsBestSellerOverride(Boolean(product.isBestSellerOverride));
    } else {
      setCode(`KD-${Math.floor(1000 + Math.random() * 9000)}`);
      setName('');
      setCategoryId(categories[0]?.id || 'cat-composts');
      setStock('0');
      setPriceInput('0');
      setUnitLabel('بسته');
      setDescription('');
      setCurrencyIndexed(true);
      setDiscountPercentInput('0');
      setDiscountLabel('');
      setIsSpecialOffer(false);
      setIsBestSellerOverride(false);
    }
    setError('');
  }, [isOpen, product, categories, currencyUnit]);

  if (!isOpen) return null;

  const parsedPriceRaw = Number(toEnglishDigits(priceInput).replace(/[,،\s]/g, '')) || 0;
  const computedRials = currencyUnit === 'toman' ? parsedPriceRaw * 10 : parsedPriceRaw;
  const previewUsd = currentUsdRials > 0 ? computedRials / currentUsdRials : 0;
  const previewUsdt = currentUsdtRials > 0 ? computedRials / currentUsdtRials : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('نام کالا نمی‌تواند خالی باشد.');
      return;
    }
    if (!code.trim()) {
      setError('کد کالا را وارد کنید.');
      return;
    }
    if (computedRials < 0) {
      setError('قیمت نمی‌تواند منفی باشد.');
      return;
    }
    const parsedStock = Number(toEnglishDigits(stock).replace(/[,،\s]/g, ''));
    const parsedDiscount = Math.min(
      90,
      Math.max(0, Math.round(Number(toEnglishDigits(discountPercentInput).replace(/[,،\s]/g, '')) || 0)),
    );
    onSave({
      id: product?.id,
      code: code.trim(),
      name: name.trim(),
      categoryId,
      stock: Number.isFinite(parsedStock) ? parsedStock : 0,
      priceRials: Math.round(computedRials),
      unitLabel: unitLabel.trim() || 'بسته',
      description: description.trim(),
      currencyIndexed,
      discountPercent: parsedDiscount,
      discountLabel: discountLabel.trim() || undefined,
      isSpecialOffer: isSpecialOffer || parsedDiscount > 0,
      isBestSellerOverride,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-900">
            {product ? 'ویرایش مشخصات و قیمت محصول' : 'افزودن محصول جدید به کاتالوگ'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">نام کالا</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                placeholder="مثال: هوموس همزیست ریشه ۲۰ لیتری"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">کد کالا</label>
              <input
                type="text"
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="font-mono-code w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                دسته‌بندی (مطابق راهنمای رنگ)
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">موجودی</label>
                <input
                  type="text"
                  dir="ltr"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">واحد</label>
                <input
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  قیمت مصرف‌کننده ({currencyUnit === 'toman' ? 'تومان' : 'ریال'})
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-col justify-center space-y-1 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span>معادل دلاری (نرخ فعلی):</span>
                  <span dir="ltr" className="tabular-nums font-medium text-slate-900">
                    {formatUsdDisplay(previewUsd)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>معادل تتری (USDT):</span>
                  <span dir="ltr" className="tabular-nums font-medium text-slate-900">
                    {formatUsdtDisplay(previewUsdt)}
                  </span>
                </div>
              </div>
            </div>

            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={currencyIndexed}
                onChange={(e) => setCurrencyIndexed(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>مشمول پیشنهاد تعدیل تورمی هنگام تغییر نرخ دلار و تتر باشد</span>
            </label>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-900">تخفیف، فروش ویژه و برچسب پرفروش</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-600">درصد تخفیف روی کالا (٪)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={discountPercentInput}
                  onChange={(e) => setDiscountPercentInput(toEnglishDigits(e.target.value))}
                  className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-left text-xs font-semibold text-slate-900"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">عنوان تخفیف (اختیاری)</label>
                <input
                  type="text"
                  value={discountLabel}
                  onChange={(e) => setDiscountLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                  placeholder="مثال: فروش ویژه شب یلدا"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-700">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={isSpecialOffer}
                  onChange={(e) => setIsSpecialOffer(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-amber-600"
                />
                <span>نمایش در بخش فروش ویژه مشتریان</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={isBestSellerOverride}
                  onChange={(e) => setIsBestSellerOverride(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                <span>نمایش در فهرست محصولات پرفروش</span>
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">توضیحات محصول</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              placeholder="توضیحات فنی، نحوه مصرف یا جزئیات باسلام..."
            />
          </div>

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
              ذخیره تغییرات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
