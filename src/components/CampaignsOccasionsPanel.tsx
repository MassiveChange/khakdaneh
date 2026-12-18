import {
  Calendar,
  Check,
  Flame,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  CurrencyDisplayUnit,
  DiscountCode,
  IranianOccasion,
  Product,
  ProductCategory,
  SalesInvoice,
} from '../types';
import { formatPersianNumber, formatPriceDisplay, toEnglishDigits } from '../utils/formatters';
import {
  getJalaliParts,
  getMonthlyOccasionSuggestions,
  JALALI_MONTH_NAMES,
} from '../utils/iranianOccasions';
import {
  getDiscountPercent,
  getEffectivePriceRials,
  getProductSalesStats,
  isProductSpecialOffer,
} from '../utils/pricing';

interface CampaignsOccasionsPanelProps {
  products: Product[];
  categories: ProductCategory[];
  invoices: SalesInvoice[];
  discountCodes: DiscountCode[];
  occasions: IranianOccasion[];
  currencyUnit: CurrencyDisplayUnit;
  onSaveDiscountCode: (code: Omit<DiscountCode, 'id' | 'usageCount' | 'createdAt'>) => void;
  onToggleDiscountCode: (id: string) => void;
  onDeleteDiscountCode: (id: string) => void;
  onSaveOccasion: (occ: Omit<IranianOccasion, 'id'>) => void;
  onDismissOccasion: (id: string, year: number) => void;
  onDeleteOccasion: (id: string) => void;
  onApplyProductDiscounts: (payload: {
    productIds: string[];
    discountPercent: number;
    discountLabel: string;
    isSpecialOffer: boolean;
  }) => void;
  onToggleBestSellerPin: (productId: string, pinned: boolean) => void;
}

export function CampaignsOccasionsPanel({
  products,
  categories,
  invoices,
  discountCodes,
  occasions,
  currencyUnit,
  onSaveDiscountCode,
  onToggleDiscountCode,
  onDeleteDiscountCode,
  onSaveOccasion,
  onDismissOccasion,
  onDeleteOccasion,
  onApplyProductDiscounts,
  onToggleBestSellerPin,
}: CampaignsOccasionsPanelProps) {
  const nowParts = useMemo(() => getJalaliParts(), []);
  const suggestions = useMemo(
    () => getMonthlyOccasionSuggestions(occasions, nowParts),
    [occasions, nowParts],
  );
  const { salesByProductId, bestSellerIds } = useMemo(
    () => getProductSalesStats(products, invoices),
    [products, invoices],
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const [statusMsg, setStatusMsg] = useState('');
  const [showOccasionForm, setShowOccasionForm] = useState(false);
  const [occTitle, setOccTitle] = useState('');
  const [occMonth, setOccMonth] = useState(String(nowParts.month));
  const [occDay, setOccDay] = useState(String(nowParts.day));
  const [occPct, setOccPct] = useState('15');
  const [occPrefix, setOccPrefix] = useState('KHAKDANEH');
  const [occCategory, setOccCategory] = useState('all');
  const [occTip, setOccTip] = useState('');

  // Custom Discount Code Form
  const [codeInput, setCodeInput] = useState('');
  const [codeTitle, setCodeTitle] = useState('');
  const [codePct, setCodePct] = useState('10');
  const [codeCategory, setCodeCategory] = useState('all');
  const [codeMinOrder, setCodeMinOrder] = useState('0');

  // Product Search for manual discount assignment
  const [prodSearch, setProdSearch] = useState('');
  const [quickPct, setQuickPct] = useState('15');
  const [quickLabel, setQuickLabel] = useState('فروش ویژه');

  const specialOfferProducts = useMemo(
    () => products.filter((p) => isProductSpecialOffer(p)),
    [products],
  );

  const slowMovingHighStock = useMemo(
    () =>
      products
        .filter((p) => p.priceRials > 0 && p.stock > 0 && (salesByProductId.get(p.id)?.qty || 0) === 0)
        .sort((a, b) => b.stock * b.priceRials - a.stock * a.priceRials)
        .slice(0, 12),
    [products, salesByProductId],
  );

  const matchingProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    const base = products.filter((p) => p.priceRials > 0);
    if (!q) return base.slice(0, 20);
    return base
      .filter((p) => `${p.name} ${p.code}`.toLowerCase().includes(q))
      .slice(0, 25);
  }, [products, prodSearch]);

  const handleGenerateOccasionPromoCode = (occ: IranianOccasion) => {
    const cleanPrefix = (occ.suggestedCodePrefix || 'KHAK')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    const generatedCode = `${cleanPrefix}${occ.suggestedDiscountPct}`;
    const alreadyExists = discountCodes.some(
      (d) => d.code.toUpperCase() === generatedCode,
    );
    const finalCode = alreadyExists
      ? `${generatedCode}-${nowParts.day}`
      : generatedCode;

    onSaveDiscountCode({
      code: finalCode,
      title: occ.title,
      discountPercent: occ.suggestedDiscountPct,
      occasionId: occ.id,
      categoryId: occ.categoryHint || 'all',
      minOrderRials: 0,
      active: true,
    });
    setStatusMsg(
      `کد تخفیف مناسبتی ${finalCode} (${formatPersianNumber(occ.suggestedDiscountPct)}٪) برای «${occ.title}» ساخته و در کیوسک و صندوق فعال شد.`,
    );
  };

  const handleLaunchOccasionSpecialSale = (occ: IranianOccasion) => {
    const pool = products.filter((p) => {
      if (p.priceRials <= 0) return false;
      if (occ.categoryHint && occ.categoryHint !== 'all') {
        return p.categoryId === occ.categoryHint;
      }
      return p.stock > 0;
    });

    const targetIds = (
      pool.length > 0
        ? pool.sort((a, b) => b.stock - a.stock).slice(0, 12)
        : products.filter((p) => p.priceRials > 0).slice(0, 12)
    ).map((p) => p.id);

    if (targetIds.length === 0) return;

    onApplyProductDiscounts({
      productIds: targetIds,
      discountPercent: occ.suggestedDiscountPct,
      discountLabel: occ.title,
      isSpecialOffer: true,
    });
    setStatusMsg(
      `کمپین فروش ویژه «${occ.title}» با ${formatPersianNumber(occ.suggestedDiscountPct)}٪ تخفیف روی ${formatPersianNumber(targetIds.length)} کالای منتخب فعال شد.`,
    );
  };

  const handleCreateCustomCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = codeInput.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) return;
    const pct = Math.min(90, Math.max(1, Math.round(Number(toEnglishDigits(codePct)) || 10)));
    const minRaw = Number(toEnglishDigits(codeMinOrder).replace(/[,،\s]/g, '')) || 0;
    const minRials = currencyUnit === 'toman' ? minRaw * 10 : minRaw;

    onSaveDiscountCode({
      code: cleanCode,
      title: codeTitle.trim() || `کد تخفیف ${cleanCode}`,
      discountPercent: pct,
      categoryId: codeCategory,
      minOrderRials: Math.max(0, minRials),
      active: true,
    });
    setCodeInput('');
    setCodeTitle('');
    setCodeMinOrder('0');
    setStatusMsg(`کد تخفیف ${cleanCode} با موفقیت ایجاد و فعال شد.`);
  };

  const handleCreateOccasion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!occTitle.trim()) return;
    const monthNum = Math.min(12, Math.max(1, Number(toEnglishDigits(occMonth)) || nowParts.month));
    const dayNum = Math.min(31, Math.max(1, Number(toEnglishDigits(occDay)) || 1));
    const pctNum = Math.min(90, Math.max(1, Number(toEnglishDigits(occPct)) || 15));

    onSaveOccasion({
      title: occTitle.trim(),
      month: monthNum,
      day: dayNum,
      durationDays: 5,
      categoryHint: occCategory,
      suggestedCodePrefix: (occPrefix.trim() || 'SPECIAL').toUpperCase().replace(/[^A-Z0-9]/g, ''),
      suggestedDiscountPct: pctNum,
      recommendedAction: 'both',
      marketingTip:
        occTip.trim() || 'مناسبت اختصاصی فروشگاه برای تولید کد تخفیف یا کمپین فروش ویژه.',
      isCustom: true,
    });

    setOccTitle('');
    setOccTip('');
    setShowOccasionForm(false);
    setStatusMsg(`مناسبت «${occTitle.trim()}» به تقویم هوشمند فروشگاه اضافه شد.`);
  };

  const parsedQuickPct = Math.min(
    90,
    Math.max(1, Math.round(Number(toEnglishDigits(quickPct)) || 15)),
  );

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <Check className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* 1. Automatic Monthly Iranian Occasion Suggestions */}
      <div className="rounded-xl border border-amber-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Sparkles className="h-5 w-5 text-amber-600" />
              <span>
                پیشنهاد هوشمند فروش ویژه و کد تخفیف بر اساس مناسبت‌های {JALALI_MONTH_NAMES[nowParts.month - 1]}{' '}
                {formatPersianNumber(nowParts.year)}
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              فروشگاه به‌صورت خودکار مناسبت‌های ماه جاری و روزهای پیش رو را پایش می‌کند تا با یک کلیک کد تخفیف بسازید یا کمپین فروش ویژه راه‌اندازی کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowOccasionForm((v) => !v)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            <span>تعریف مناسبت جدید ایران / فروشگاه</span>
          </button>
        </div>

        {showOccasionForm && (
          <form
            onSubmit={handleCreateOccasion}
            className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 sm:grid-cols-6"
          >
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                عنوان مناسبت
              </label>
              <input
                type="text"
                value={occTitle}
                onChange={(e) => setOccTitle(e.target.value)}
                placeholder="مثال: جشنواره پاییزی خاک دانه"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">ماه شمسی</label>
              <select
                value={occMonth}
                onChange={(e) => setOccMonth(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {JALALI_MONTH_NAMES.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">روز</label>
              <input
                type="text"
                dir="ltr"
                value={occDay}
                onChange={(e) => setOccDay(toEnglishDigits(e.target.value))}
                className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                تخفیف پیشنهادی (٪)
              </label>
              <input
                type="text"
                dir="ltr"
                value={occPct}
                onChange={(e) => setOccPct(toEnglishDigits(e.target.value))}
                className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                پیشوند کد (انگلیسی)
              </label>
              <input
                type="text"
                dir="ltr"
                value={occPrefix}
                onChange={(e) => setOccPrefix(e.target.value.toUpperCase())}
                className="font-mono-code w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                دسته پیشنهادی فروش ویژه
              </label>
              <select
                value={occCategory}
                onChange={(e) => setOccCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="all">همه محصولات فروشگاه</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                توضیح و پیشنهاد کمپین
              </label>
              <input
                type="text"
                value={occTip}
                onChange={(e) => setOccTip(e.target.value)}
                placeholder="پیشنهاد فروش ویژه برای دسته‌بندی هدف..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full cursor-pointer rounded-lg bg-emerald-700 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                ذخیره مناسبت
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {suggestions.length === 0 ? (
            <div className="col-span-full rounded-xl border border-slate-100 bg-slate-50 p-6 text-center text-xs text-slate-500">
              پیشنهاد جدیدی در این ماه باقی نمانده است. می‌توانید از جدول تقویم سالانه پایین مناسبت دلخواه را اجرا یا تعریف کنید.
            </div>
          ) : (
            suggestions.map(({ occasion, urgencyLabel }) => {
              const catName =
                occasion.categoryHint === 'all'
                  ? 'همه دسته‌ها'
                  : categoryMap.get(occasion.categoryHint)?.name || 'محصولات منتخب';
              return (
                <div
                  key={occasion.id}
                  className="flex flex-col justify-between rounded-xl border border-amber-200 bg-amber-50/40 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>{urgencyLabel}</span>
                          <span>·</span>
                          <span>
                            پیشنهاد {formatPersianNumber(occasion.suggestedDiscountPct)}٪ تخفیف
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-slate-900">
                          {occasion.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDismissOccasion(occasion.id, nowParts.year)}
                        className="cursor-pointer text-[11px] text-slate-400 hover:text-slate-700"
                      >
                        رد امسال
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-slate-600">
                      {occasion.marketingTip}{' '}
                      <span className="font-medium text-slate-800">(هدف: {catName})</span>
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-amber-200/70 pt-3">
                    <button
                      type="button"
                      onClick={() => handleGenerateOccasionPromoCode(occasion)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#111C17] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                    >
                      <Tag className="h-3.5 w-3.5" />
                      <span>
                        تولید خودکار کد {occasion.suggestedCodePrefix}
                        {occasion.suggestedDiscountPct}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLaunchOccasionSpecialSale(occasion)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>ساخت فروش ویژه ({formatPersianNumber(occasion.suggestedDiscountPct)}٪)</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Promo Codes + Product Discounts Studio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Promo Codes Manager */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              کدهای تخفیف فعال و مناسبتی ({formatPersianNumber(discountCodes.length)})
            </h3>
          </div>

          <form onSubmit={handleCreateCustomCode} className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="font-semibold text-slate-800">ایجاد کد تخفیف دستی</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                dir="ltr"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="کد (مثلا KHAK20)"
                className="font-mono-code rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left uppercase"
              />
              <input
                type="text"
                dir="ltr"
                value={codePct}
                onChange={(e) => setCodePct(toEnglishDigits(e.target.value))}
                placeholder="درصد تخفیف"
                className="tabular-nums rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={codeTitle}
                onChange={(e) => setCodeTitle(e.target.value)}
                placeholder="عنوان (مثال: تخفیف مشتریان ویژه)"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <select
                value={codeCategory}
                onChange={(e) => setCodeCategory(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
              >
                <option value="all">همه دسته‌ها</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                dir="ltr"
                value={codeMinOrder}
                onChange={(e) => setCodeMinOrder(toEnglishDigits(e.target.value))}
                placeholder={`حداقل خرید (${currencyUnit === 'toman' ? 'تومان' : 'ریال'})`}
                className="tabular-nums flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-emerald-700 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-800"
              >
                ایجاد کد
              </button>
            </div>
          </form>

          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {discountCodes.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                هنوز کد تخفیفی ایجاد نشده است. از پیشنهادهای مناسبتی بالا یا فرم ایجاد استفاده کنید.
              </div>
            ) : (
              discountCodes.map((dc) => (
                <div
                  key={dc.id}
                  className="flex items-center justify-between gap-2 p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span dir="ltr" className="font-mono-code font-bold text-slate-900">
                        {dc.code}
                      </span>
                      <span className="tabular-nums font-bold text-red-600">
                        {formatPersianNumber(dc.discountPercent)}٪
                      </span>
                      <span className={dc.active ? 'text-emerald-700' : 'text-slate-400'}>
                        ({dc.active ? 'فعال' : 'متوقف'})
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {dc.title} · استفاده: {formatPersianNumber(dc.usageCount)} بار
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleDiscountCode(dc.id)}
                      className="cursor-pointer rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
                    >
                      {dc.active ? 'توقف' : 'فعال'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDiscountCode(dc.id)}
                      className="cursor-pointer p-1 text-slate-400 hover:text-red-600"
                      title="حذف کد"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Product Discounts, Special Offers & Best Seller Pinning */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                تخفیف روی محصولات، فروش ویژه ({formatPersianNumber(specialOfferProducts.length)}) و پرفروش‌ها ({formatPersianNumber(bestSellerIds.size)})
              </h3>
              <p className="text-[11px] text-slate-500">
                کالاهای فروش ویژه در کیوسک مشتریان با خط زدن قیمت قبلی و درصد تخفیف برجسته می‌شوند.
              </p>
            </div>
            {slowMovingHighStock.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onApplyProductDiscounts({
                    productIds: slowMovingHighStock.slice(0, 8).map((p) => p.id),
                    discountPercent: parsedQuickPct,
                    discountLabel: quickLabel.trim() || 'حراج خروج از رسوب',
                    isSpecialOffer: true,
                  });
                  setStatusMsg(
                    `${formatPersianNumber(parsedQuickPct)}٪ تخفیف روی ۸ کالای دارای موجودی بالا بدون فروش اخیر اعمال شد.`,
                  );
                }}
                className="cursor-pointer rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
              >
                اعمال {formatPersianNumber(parsedQuickPct)}٪ تخفیف روی کالاهای رسوبی انبار
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
            <input
              type="text"
              value={prodSearch}
              onChange={(e) => setProdSearch(e.target.value)}
              placeholder="جستجوی محصول برای تخفیف یا پرفروش..."
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <input
              type="text"
              dir="ltr"
              value={quickPct}
              onChange={(e) => setQuickPct(toEnglishDigits(e.target.value))}
              placeholder="درصد تخفیف سریع (٪)"
              className="tabular-nums rounded-lg border border-slate-300 px-3 py-1.5 text-left"
            />
            <input
              type="text"
              value={quickLabel}
              onChange={(e) => setQuickLabel(e.target.value)}
              placeholder="عنوان فروش ویژه"
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>

          <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[600px] border-collapse text-right text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">کالا</th>
                  <th className="px-3 py-2">قیمت پایه</th>
                  <th className="px-3 py-2">قیمت با تخفیف</th>
                  <th className="px-3 py-2 text-center">فروش ویژه</th>
                  <th className="px-3 py-2 text-center">پرفروش</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matchingProducts.map((p) => {
                  const disc = getDiscountPercent(p);
                  const eff = getEffectivePriceRials(p);
                  const isSpecial = isProductSpecialOffer(p);
                  const isPinnedBest = Boolean(p.isBestSellerOverride);
                  const autoBest = bestSellerIds.has(p.id);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        <div className="text-[11px] text-slate-500">
                          موجودی: {formatPersianNumber(p.stock)} · فروش ثبت‌شده:{' '}
                          {formatPersianNumber(salesByProductId.get(p.id)?.qty || 0)}
                        </div>
                      </td>
                      <td className="tabular-nums px-3 py-2 text-slate-600">
                        {formatPriceDisplay(p.priceRials, currencyUnit)}
                      </td>
                      <td className="tabular-nums px-3 py-2 font-bold text-emerald-800">
                        {formatPriceDisplay(eff, currencyUnit)}
                        {disc > 0 && (
                          <span className="mr-1.5 text-[11px] text-red-600">
                            ({formatPersianNumber(disc)}٪)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {isSpecial ? (
                          <button
                            type="button"
                            onClick={() =>
                              onApplyProductDiscounts({
                                productIds: [p.id],
                                discountPercent: 0,
                                discountLabel: '',
                                isSpecialOffer: false,
                              })
                            }
                            className="cursor-pointer rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                          >
                            لغو تخفیف
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onApplyProductDiscounts({
                                productIds: [p.id],
                                discountPercent: parsedQuickPct,
                                discountLabel: quickLabel.trim() || 'فروش ویژه',
                                isSpecialOffer: true,
                              })
                            }
                            className="cursor-pointer rounded border border-emerald-700 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50"
                          >
                            اعمال {formatPersianNumber(parsedQuickPct)}٪
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleBestSellerPin(p.id, !isPinnedBest)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                            isPinnedBest || autoBest
                              ? 'border-amber-400 bg-amber-50 text-amber-900'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Flame className="h-3 w-3" />
                          <span>
                            {isPinnedBest ? 'پین پرفروش' : autoBest ? 'پرفروش خودکار' : 'پین کن'}
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. Full Annual Iranian Occasions Calendar Reference */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
          تقویم کامل مناسبت‌های ایران ({formatPersianNumber(occasions.length)} مناسبت تعریف‌شده)
        </div>
        <div className="max-h-72 overflow-auto">
          <table className="w-full min-w-[720px] border-collapse text-right text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-white text-slate-600">
              <tr>
                <th className="px-4 py-2.5">زمان شمسی</th>
                <th className="px-4 py-2.5">عنوان مناسبت</th>
                <th className="px-4 py-2.5">تخفیف پیشنهادی</th>
                <th className="px-4 py-2.5">پیشوند کد</th>
                <th className="px-4 py-2.5 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...occasions]
                .sort((a, b) => a.month - b.month || a.day - b.day)
                .map((occ) => (
                  <tr key={occ.id} className="hover:bg-slate-50">
                    <td className="tabular-nums px-4 py-2.5 font-medium text-slate-700">
                      {formatPersianNumber(occ.day)} {JALALI_MONTH_NAMES[occ.month - 1]}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{occ.title}</div>
                      <div className="text-[11px] text-slate-500">{occ.marketingTip}</div>
                    </td>
                    <td className="tabular-nums px-4 py-2.5 font-bold text-emerald-800">
                      {formatPersianNumber(occ.suggestedDiscountPct)}٪
                    </td>
                    <td dir="ltr" className="font-mono-code px-4 py-2.5 text-right text-slate-600">
                      {occ.suggestedCodePrefix}
                      {occ.suggestedDiscountPct}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleGenerateOccasionPromoCode(occ)}
                          className="cursor-pointer rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        >
                          ساخت کد
                        </button>
                        {occ.isCustom && (
                          <button
                            type="button"
                            onClick={() => onDeleteOccasion(occ.id)}
                            className="cursor-pointer p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
