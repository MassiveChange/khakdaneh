import { Check, ExternalLink, Package, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  BasalamSyncDiff,
  BasalamSyncProduct,
  CurrencyDisplayUnit,
  Product,
  ProductCategory,
} from '../types';
import {
  formatJalaliDateTime,
  formatPersianNumber,
  formatPriceDisplay,
} from '../utils/formatters';

interface BasalamSyncViewProps {
  products: Product[];
  categories: ProductCategory[];
  currencyUnit: CurrencyDisplayUnit;
  lastSyncedAt?: string;
  onFetchBasalam: () => Promise<{
    products: BasalamSyncProduct[];
    source: string;
    syncedAt: string;
    warning?: string;
  }>;
  onApplySync: (payload: {
    selectedNewIds: number[];
    selectedUpdateIds: number[];
    syncPrice: boolean;
    syncStock: boolean;
    syncDescription: boolean;
    remoteProducts: BasalamSyncProduct[];
  }) => void;
  refreshSignal?: number;
}

export function BasalamSyncView({
  products,
  categories,
  currencyUnit,
  lastSyncedAt,
  onFetchBasalam,
  onApplySync,
  refreshSignal = 0,
}: BasalamSyncViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [syncSource, setSyncSource] = useState<string>('');
  const [remoteProducts, setRemoteProducts] = useState<BasalamSyncProduct[]>([]);
  const [diff, setDiff] = useState<BasalamSyncDiff | null>(null);

  const [selectedNewIds, setSelectedNewIds] = useState<Set<number>>(new Set());
  const [selectedUpdateIds, setSelectedUpdateIds] = useState<Set<number>>(new Set());
  const [syncPrice, setSyncPrice] = useState(false);
  const [syncStock, setSyncStock] = useState(true);
  const [syncDescription, setSyncDescription] = useState(true);
  const [appliedBanner, setAppliedBanner] = useState('');
  const [listMode, setListMode] = useState<'linked' | 'unregistered'>('linked');

  const basalamLocalProducts = products.filter((p) => Boolean(p.basalamId));
  const unregisteredProducts = products.filter((p) => !p.basalamId);
  const displayedProducts = listMode === 'linked' ? basalamLocalProducts : unregisteredProducts;
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const handleFetchFromBasalam = async () => {
    setLoading(true);
    setError('');
    setWarning('');
    setAppliedBanner('');
    try {
      const res = await onFetchBasalam();
      setRemoteProducts(res.products);
      setSyncSource(res.source);
      if (res.warning) setWarning(res.warning);

      const localByBasalamId = new Map<number, Product>();
      for (const p of products) {
        if (p.basalamId) localByBasalamId.set(p.basalamId, p);
      }

      const newItems: BasalamSyncProduct[] = [];
      const updatedItems: BasalamSyncDiff['updatedProducts'] = [];
      let unchangedCount = 0;

      for (const rp of res.products) {
        const local = localByBasalamId.get(rp.basalamId);
        if (!local) {
          newItems.push(rp);
        } else {
          const priceChanged = rp.priceRials > 0 && rp.priceRials !== local.priceRials;
          const stockChanged = rp.stock !== local.stock;
          const descriptionChanged =
            Boolean(rp.description) &&
            rp.description.trim() !== (local.basalamDescription || local.description || '').trim();

          if (priceChanged || stockChanged || descriptionChanged) {
            updatedItems.push({
              localProductId: local.id,
              localName: local.name,
              localPriceRials: local.priceRials,
              localStock: local.stock,
              localDescription: local.description,
              remote: rp,
              priceChanged,
              stockChanged,
              descriptionChanged,
            });
          } else {
            unchangedCount++;
          }
        }
      }

      setDiff({
        newProducts: newItems,
        updatedProducts: updatedItems,
        unchangedCount,
        totalRemote: res.products.length,
        syncedAt: res.syncedAt,
      });
      setSelectedNewIds(new Set(newItems.map((i) => i.basalamId)));
      setSelectedUpdateIds(new Set(updatedItems.map((u) => u.remote.basalamId)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در برقراری ارتباط با باسلام');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (refreshSignal > 0) {
      void handleFetchFromBasalam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  const handleConfirmSync = () => {
    if (!diff) return;
    onApplySync({
      selectedNewIds: Array.from(selectedNewIds),
      selectedUpdateIds: Array.from(selectedUpdateIds),
      syncPrice,
      syncStock,
      syncDescription,
      remoteProducts,
    });
    setAppliedBanner(
      `همگام‌سازی برای ${formatPersianNumber(selectedNewIds.size)} محصول جدید و ${formatPersianNumber(selectedUpdateIds.size)} بروزرسانی با موفقیت انجام شد.`,
    );
    setDiff(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            استخراج و همگام‌سازی محصولات با سایت باسلام
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            ارتباط مستقیم با غرفه{' '}
            <a
              href="https://basalam.com/khakdaneh"
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="font-mono-code font-medium text-emerald-700 underline underline-offset-2"
            >
              basalam.com/khakdaneh
            </a>{' '}
            برای دریافت و همگام‌سازی عنوان، قیمت، موجودی و توضیحات محصولات
          </p>
        </div>

        <button
          type="button"
          onClick={handleFetchFromBasalam}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-2 self-start whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'در حال دریافت اطلاعات از باسلام...' : 'بررسی و همگام‌سازی از باسلام'}</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">محصولات متصل به باسلام در سیستم</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(basalamLocalProducts.length)} محصول
          </div>
          <div className="mt-1 text-xs text-slate-500">استخراج‌شده از غرفه تولیدی خاک دانه</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">آخرین همگام‌سازی</div>
          <div className="mt-1.5 text-base font-bold text-slate-900">
            {lastSyncedAt ? formatJalaliDateTime(lastSyncedAt) : 'بارگذاری اولیه کاتالوگ'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {syncSource === 'live'
              ? 'اتصال زنده به سرور باسلام'
              : syncSource === 'cached'
                ? 'نسخه پشتیبان استخراج‌شده باسلام'
                : 'آماده بروزرسانی لحظه‌ای'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">سیاست حفظ مبنای ۲۴ آذر</div>
          <div className="mt-1.5 text-sm font-semibold text-slate-900">
            اعمال تغییرات با انتخاب کاربر
          </div>
          <div className="mt-1 text-xs text-slate-500">
            قبل از بازنویسی قیمت‌ها پیش‌نمایش تفاوت‌ها نمایش داده می‌شود
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {warning && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          دسترسی زنده با محدودیت موقت باسلام مواجه شد؛ اطلاعات از آخرین نسخه استخراج‌شده بارگذاری گردید ({warning}).
        </div>
      )}

      {appliedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
          <Check className="h-4 w-4 text-emerald-700" />
          <span>{appliedBanner}</span>
        </div>
      )}

      {/* Live Diff Review Panel */}
      {diff && (
        <div className="space-y-4 rounded-xl border border-slate-300 bg-white p-5">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                گزارش مقایسه کاتالوگ باسلام ({formatPersianNumber(diff.totalRemote)} محصول)
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                {formatPersianNumber(diff.newProducts.length)} محصول جدید ·{' '}
                {formatPersianNumber(diff.updatedProducts.length)} محصول دارای اختلاف ·{' '}
                {formatPersianNumber(diff.unchangedCount)} محصول بدون تغییر
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={syncPrice}
                  onChange={(e) => setSyncPrice(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                <span>بروزرسانی قیمت از باسلام</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={syncStock}
                  onChange={(e) => setSyncStock(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                <span>بروزرسانی موجودی</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={syncDescription}
                  onChange={(e) => setSyncDescription(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                <span>بروزرسانی توضیحات</span>
              </label>
            </div>
          </div>

          {diff.newProducts.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-bold text-slate-800">
                محصولات جدید در باسلام ({formatPersianNumber(diff.newProducts.length)})
              </h3>
              <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {diff.newProducts.map((item) => (
                  <label
                    key={item.basalamId}
                    className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedNewIds.has(item.basalamId)}
                        onChange={() => {
                          setSelectedNewIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(item.basalamId)) next.delete(item.basalamId);
                            else next.add(item.basalamId);
                            return next;
                          });
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                      />
                      <span className="font-medium text-slate-900">{item.name}</span>
                    </div>
                    <span className="tabular-nums shrink-0 text-slate-600">
                      {formatPriceDisplay(item.priceRials, currencyUnit)}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {diff.updatedProducts.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-bold text-slate-800">
                محصولات دارای تغییر قیمت / موجودی / توضیحات ({formatPersianNumber(diff.updatedProducts.length)})
              </h3>
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {diff.updatedProducts.map((u) => (
                  <label
                    key={u.remote.basalamId}
                    className="flex cursor-pointer flex-col justify-between gap-2 px-3 py-2.5 text-xs hover:bg-slate-50 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedUpdateIds.has(u.remote.basalamId)}
                        onChange={() => {
                          setSelectedUpdateIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(u.remote.basalamId)) next.delete(u.remote.basalamId);
                            else next.add(u.remote.basalamId);
                            return next;
                          });
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                      />
                      <div>
                        <div className="font-medium text-slate-900">{u.localName}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {[
                            u.priceChanged ? 'تغییر قیمت' : null,
                            u.stockChanged
                              ? `موجودی: ${formatPersianNumber(u.localStock)} ← ${formatPersianNumber(u.remote.stock)}`
                              : null,
                            u.descriptionChanged ? 'بروزرسانی توضیحات' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                    </div>

                    {u.priceChanged && (
                      <div className="tabular-nums flex shrink-0 items-center gap-2">
                        <span className="text-slate-400">
                          فعلی: {formatPriceDisplay(u.localPriceRials, currencyUnit)}
                        </span>
                        <span className="font-semibold text-emerald-700">
                          باسلام: {formatPriceDisplay(u.remote.priceRials, currencyUnit)}
                        </span>
                      </div>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setDiff(null)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              بستن بدون اعمال
            </button>
            <button
              type="button"
              onClick={handleConfirmSync}
              className="cursor-pointer rounded-lg bg-emerald-700 px-5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              تایید و اعمال همگام‌سازی انتخاب‌شده
            </button>
          </div>
        </div>
      )}

      {/* List of Basalam-imported or Unregistered products */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <span className="text-xs font-semibold text-slate-700">
            {listMode === 'linked'
              ? `فهرست محصولات متصل به غرفه باسلام (${formatPersianNumber(basalamLocalProducts.length)} مورد)`
              : `فهرست محصولات ثبت‌نشده در باسلام (${formatPersianNumber(unregisteredProducts.length)} مورد)`}
          </span>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 text-xs">
            <button
              type="button"
              onClick={() => setListMode('linked')}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-medium ${
                listMode === 'linked'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ثبت‌شده در باسلام ({formatPersianNumber(basalamLocalProducts.length)})
            </button>
            <button
              type="button"
              onClick={() => setListMode('unregistered')}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-medium ${
                listMode === 'unregistered'
                  ? 'bg-amber-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ثبت‌نشده در باسلام ({formatPersianNumber(unregisteredProducts.length)})
            </button>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {displayedProducts.map((item) => {
            const cat = categoryMap.get(item.categoryId);
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 px-4 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  {item.photoUrl ? (
                    <img
                      src={item.photoUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                      <Package className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{ backgroundColor: cat?.hex || '#64748B' }}
                      />
                      <span className="font-medium text-slate-900">{item.name}</span>
                      <span dir="ltr" className="font-mono-code text-[11px] text-slate-400">
                        {item.code}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4 text-xs">
                  <div className="text-left">
                    <div className="tabular-nums font-semibold text-slate-900">
                      {formatPriceDisplay(item.priceRials, currencyUnit)}
                    </div>
                    <div className="tabular-nums text-[11px] text-slate-500">
                      موجودی: {formatPersianNumber(item.stock)}
                    </div>
                  </div>
                  {item.basalamUrl ? (
                    <a
                      href={item.basalamUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-50"
                    >
                      <span>باسلام</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-[11px] font-medium text-amber-700">
                      ثبت‌نشده در باسلام
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
