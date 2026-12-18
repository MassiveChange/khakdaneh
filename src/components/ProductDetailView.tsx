import {
  ArrowRight,
  ExternalLink,
  Package,
  Pencil,
  ShoppingBag,
} from 'lucide-react';
import { useMemo } from 'react';
import {
  CurrencyDisplayUnit,
  PriceChangeRecord,
  Product,
  ProductCategory,
} from '../types';
import {
  formatJalaliDateTime,
  formatPersianNumber,
  formatPriceDisplay,
  formatUsdDisplay,
  formatUsdtDisplay,
} from '../utils/formatters';
import { ProductThumb } from './ProductThumb';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  categories: ProductCategory[];
  priceHistory: PriceChangeRecord[];
  currencyUnit: CurrencyDisplayUnit;
  currentUsdRials: number;
  currentUsdtRials: number;
  baseline24AzarUsdRials: number;
  baseline24AzarUsdtRials: number;
  appliedUsdInflationPct?: number;
  onBack: () => void;
  onOpenCategory: (categoryId: string) => void;
  onSelectProduct: (product: Product) => void;
  onEditProduct: (product: Product) => void;
  onAddToCart: (product: Product, goToStore: boolean) => void;
  canEdit?: boolean;
  canOperatePos?: boolean;
}

export function ProductDetailView({
  product,
  allProducts,
  categories,
  priceHistory,
  currencyUnit,
  currentUsdRials,
  currentUsdtRials,
  baseline24AzarUsdRials,
  baseline24AzarUsdtRials,
  appliedUsdInflationPct = 3.5,
  onBack,
  onOpenCategory,
  onSelectProduct,
  onEditProduct,
  onAddToCart,
  canEdit = true,
  canOperatePos = true,
}: ProductDetailViewProps) {
  const category = categories.find((c) => c.id === product.categoryId);

  const relatedProducts = useMemo(() => {
    return allProducts
      .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
      .slice(0, 8);
  }, [allProducts, product.categoryId, product.id]);

  const itemPriceHistory = useMemo(() => {
    return priceHistory.filter((h) => h.productId === product.id);
  }, [priceHistory, product.id]);

  const anchorPrice =
    product.base24AzarPriceRials > 0 ? product.base24AzarPriceRials : product.priceRials;
  const baseUsd = baseline24AzarUsdRials > 0 ? anchorPrice / baseline24AzarUsdRials : 0;
  const baseUsdt = baseline24AzarUsdtRials > 0 ? anchorPrice / baseline24AzarUsdtRials : 0;
  const liveUsd = currentUsdRials > 0 ? product.priceRials / currentUsdRials : 0;
  const liveUsdt = currentUsdtRials > 0 ? product.priceRials / currentUsdtRials : 0;
  const dualShieldRials =
    baseline24AzarUsdRials > 0
      ? Math.round(anchorPrice * (currentUsdRials / baseline24AzarUsdRials) * (1 + appliedUsdInflationPct / 100))
      : product.priceRials;

  return (
    <div className="space-y-6">
      {/* Breadcrumb bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 hover:text-emerald-800"
          >
            <ArrowRight className="h-4 w-4" />
            <span>بازگشت به لیست محصولات</span>
          </button>
          <span aria-hidden="true">/</span>
          {category && (
            <>
              <button
                type="button"
                onClick={() => onOpenCategory(category.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 hover:text-emerald-800"
              >
                <span
                  className="h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: category.hex }}
                />
                <span>{category.name}</span>
              </button>
              <span aria-hidden="true">/</span>
            </>
          )}
          <span className="font-semibold text-slate-900">{product.name}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => onEditProduct(product)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>ویرایش کالا</span>
            </button>
          )}
          {canOperatePos && (
            <button
              type="button"
              onClick={() => onAddToCart(product, true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>فروش و ثبت در فاکتور فروشگاه</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-column Product Showcase */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-5">
            {product.photoUrl ? (
              <div className="overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
                <img
                  src={product.photoUrl}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="h-80 w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex h-80 flex-col items-center justify-center rounded-lg border border-slate-100 bg-slate-50 p-6 text-center">
                <div
                  className="mb-4 flex h-16 w-16 items-center justify-center rounded-xl border border-black/10 bg-white"
                >
                  <Package className="h-8 w-8 text-slate-500" />
                </div>
                <div className="text-sm font-bold text-slate-800">{product.name}</div>
                <div dir="ltr" className="font-mono-code mt-1 text-xs text-slate-500">
                  {product.code}
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>کد کالا: <strong dir="ltr" className="font-mono-code text-slate-900">{product.code}</strong></span>
              <span>واحد: <strong className="text-slate-900">{product.unitLabel}</strong></span>
              {product.basalamUrl && (
                <a
                  href={product.basalamUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-900"
                >
                  <span>صفحه در باسلام</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                {category && (
                  <button
                    type="button"
                    onClick={() => onOpenCategory(category.id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 hover:text-emerald-800"
                  >
                    <span
                      className="h-3 w-3 rounded-xs border border-black/10"
                      style={{ backgroundColor: category.hex }}
                    />
                    <span>{category.name}</span>
                  </button>
                )}
                {product.rowNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>ردیف {formatPersianNumber(product.rowNumber)} کاتالوگ ۲۴ آذر</span>
                  </>
                )}
              </div>

              <h1 className="mt-2 text-2xl font-bold text-slate-900">{product.name}</h1>

              <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                <div>
                  <div className="text-xs text-slate-500">قیمت فعلی فروش</div>
                  <div className="tabular-nums mt-1 text-xl font-bold text-emerald-800">
                    {formatPriceDisplay(product.priceRials, currencyUnit)}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-500">قیمت مبنای ۲۴ آذر ۱۴۰۵</div>
                  <div className="tabular-nums mt-1 text-base font-semibold text-slate-800">
                    {formatPriceDisplay(product.base24AzarPriceRials, currencyUnit)}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-500">موجودی فعلی انبار</div>
                  <div
                    className={`tabular-nums mt-1 text-base font-bold ${
                      product.stock > 0
                        ? 'text-slate-900'
                        : product.stock < 0
                          ? 'text-red-600'
                          : 'text-slate-400'
                    }`}
                  >
                    {formatPersianNumber(product.stock)} {product.unitLabel}
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="text-slate-500">معادل ارزی ۲۴ آذر ۱۴۰۵</div>
                  <div className="mt-1.5 flex items-center justify-between font-medium text-slate-900">
                    <span>دلار: <span dir="ltr" className="tabular-nums">{formatUsdDisplay(baseUsd)}</span></span>
                    <span>تتر: <span dir="ltr" className="tabular-nums">{formatUsdtDisplay(baseUsdt)}</span></span>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="text-slate-500">ارزش با نرخ لحظه‌ای امروز</div>
                  <div className="mt-1.5 flex items-center justify-between font-medium text-slate-900">
                    <span>دلار: <span dir="ltr" className="tabular-nums">{formatUsdDisplay(liveUsd)}</span></span>
                    <span>تتر: <span dir="ltr" className="tabular-nums">{formatUsdtDisplay(liveUsdt)}</span></span>
                  </div>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                  <div className="text-emerald-800">قیمت پیشنهادی سپر دوگانه (ریال + تورم دلار)</div>
                  <div className="tabular-nums mt-1.5 font-bold text-emerald-900">
                    {formatPriceDisplay(dualShieldRials, currencyUnit)}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <h2 className="text-xs font-bold text-slate-700">توضیحات محصول</h2>
                <p className="mt-1.5 text-sm leading-7 text-slate-700">
                  {product.description || 'توضیحات تکمیلی برای این محصول ثبت نشده است.'}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <div className="text-xs text-slate-500">
                آخرین بروزرسانی: {formatJalaliDateTime(product.updatedAt)}
              </div>
              {canOperatePos && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAddToCart(product, false)}
                    className="cursor-pointer rounded-lg border border-emerald-700 bg-white px-4 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    افزودن به سبد فروشگاه
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToCart(product, true)}
                    className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    ثبت فروش فوری در فروشگاه
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Product-specific price change history */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-base font-bold text-slate-900">
          تاریخچه تغییرات قیمت این محصول ({formatPersianNumber(itemPriceHistory.length)} مورد)
        </h2>
        {itemPriceHistory.length === 0 ? (
          <p className="text-xs text-slate-500">
            تاکنون تغییری روی قیمت مبنای ۲۴ آذر این محصول ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">زمان تغییر</th>
                  <th className="px-3 py-2">قیمت قبلی</th>
                  <th className="px-3 py-2">قیمت جدید</th>
                  <th className="px-3 py-2">درصد تغییر</th>
                  <th className="px-3 py-2">علت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemPriceHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="tabular-nums px-3 py-2 text-slate-600">
                      {formatJalaliDateTime(h.createdAt)}
                    </td>
                    <td className="tabular-nums px-3 py-2 text-slate-500">
                      {formatPriceDisplay(h.oldPriceRials, currencyUnit)}
                    </td>
                    <td className="tabular-nums px-3 py-2 font-semibold text-slate-900">
                      {formatPriceDisplay(h.newPriceRials, currencyUnit)}
                    </td>
                    <td dir="ltr" className="tabular-nums px-3 py-2 text-right">
                      {h.changePercent > 0 ? '+' : ''}
                      {h.changePercent.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2 text-slate-600">{h.reasonLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Related products in the same category */}
      {relatedProducts.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              محصولات مرتبط در دسته‌بندی «{category?.name}»
            </h2>
            {category && (
              <button
                type="button"
                onClick={() => onOpenCategory(category.id)}
                className="cursor-pointer text-xs font-medium text-emerald-700 hover:text-emerald-900"
              >
                مشاهده همه کالاهای این دسته
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => onSelectProduct(rel)}
                className="flex cursor-pointer flex-col justify-between rounded-lg border border-slate-200 p-3.5 text-right transition-colors hover:border-emerald-500 hover:bg-slate-50"
              >
                <div className="flex items-start gap-2.5">
                  <ProductThumb
                    src={rel.photoUrl}
                    alt={rel.name}
                    className="h-11 w-11 rounded-md"
                    iconClassName="h-4 w-4"
                  />
                  <div className="min-w-0">
                    <div dir="ltr" className="font-mono-code text-right text-[11px] text-slate-400">
                      {rel.code}
                    </div>
                    <div className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">
                      {rel.name}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                  <span className="tabular-nums font-bold text-emerald-800">
                    {formatPriceDisplay(rel.priceRials, currencyUnit)}
                  </span>
                  <span className="tabular-nums text-slate-500">
                    موجودی: {formatPersianNumber(rel.stock)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
