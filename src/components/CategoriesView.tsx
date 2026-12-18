import { ExternalLink, Pencil, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CategoryColorKey,
  CurrencyDisplayUnit,
  Product,
  ProductCategory,
} from '../types';
import { formatPersianNumber, formatPriceDisplay } from '../utils/formatters';
import { ProductThumb } from './ProductThumb';

interface CategoriesViewProps {
  categories: ProductCategory[];
  products: Product[];
  currencyUnit: CurrencyDisplayUnit;
  onSaveCategory: (cat: ProductCategory) => void;
  onDeleteCategory: (catId: string) => void;
  onSelectProduct: (product: Product) => void;
  onOpenCategoryInCatalog: (categoryId: string) => void;
  onAddToCart: (product: Product, goToStore: boolean) => void;
  openCreateSignal?: number;
}

const COLOR_PRESETS: {
  key: CategoryColorKey;
  label: string;
  hex: string;
  bgTint: string;
  borderTint: string;
  textTint: string;
}[] = [
  { key: 'orange', label: 'نارنجی', hex: '#EA580C', bgTint: 'bg-orange-50', borderTint: 'border-orange-200', textTint: 'text-orange-800' },
  { key: 'yellow', label: 'زرد', hex: '#CA8A04', bgTint: 'bg-amber-50', borderTint: 'border-amber-200', textTint: 'text-amber-800' },
  { key: 'pink', label: 'صورتی', hex: '#DB2777', bgTint: 'bg-pink-50', borderTint: 'border-pink-200', textTint: 'text-pink-800' },
  { key: 'green', label: 'سبز', hex: '#16A34A', bgTint: 'bg-emerald-50', borderTint: 'border-emerald-200', textTint: 'text-emerald-800' },
  { key: 'blue', label: 'آبی', hex: '#0284C7', bgTint: 'bg-sky-50', borderTint: 'border-sky-200', textTint: 'text-sky-800' },
  { key: 'purple', label: 'بنفش', hex: '#7C3AED', bgTint: 'bg-violet-50', borderTint: 'border-violet-200', textTint: 'text-violet-800' },
  { key: 'slate', label: 'خاکستری', hex: '#475569', bgTint: 'bg-slate-50', borderTint: 'border-slate-200', textTint: 'text-slate-800' },
];

export function CategoriesView({
  categories,
  products,
  currencyUnit,
  onSaveCategory,
  onDeleteCategory,
  onSelectProduct,
  onOpenCategoryInCatalog,
  onAddToCart,
  openCreateSignal = 0,
}: CategoriesViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [colorKey, setColorKey] = useState<CategoryColorKey>('green');
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    categories[0]?.id || 'cat-fertilizers',
  );

  const activeCategory = categories.find((c) => c.id === activeCategoryId) || categories[0];

  const relatedProducts = useMemo(() => {
    if (!activeCategory) return [];
    return products.filter((p) => p.categoryId === activeCategory.id);
  }, [products, activeCategory]);

  const startCreate = () => {
    setEditingId('new');
    setName('');
    setDescription('');
    setColorKey('slate');
  };

  useEffect(() => {
    if (openCreateSignal > 0) {
      startCreate();
    }
  }, [openCreateSignal]);

  const startEdit = (cat: ProductCategory, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description);
    setColorKey(cat.colorKey);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const preset = COLOR_PRESETS.find((c) => c.key === colorKey) || COLOR_PRESETS[0];
    const existing = categories.find((c) => c.id === editingId);
    onSaveCategory({
      id: editingId === 'new' || !editingId ? `cat-${Date.now()}` : editingId,
      name: name.trim(),
      description: description.trim(),
      colorKey: preset.key,
      hex: preset.hex,
      bgTint: preset.bgTint,
      borderTint: preset.borderTint,
      textTint: preset.textTint,
      isSystemDefault: existing?.isSystemDefault,
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            دسته‌بندی رنگی و محصولات مرتبط هر گروه
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            با کلیک روی هر دسته‌بندی، تمام کالاهای مرتبط آن گروه در پایین نمایش داده می‌شوند و با کلیک روی هر کالا صفحه محصول باز می‌شود.
          </p>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="inline-flex cursor-pointer items-center gap-2 self-start whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          <span>دسته‌بندی جدید</span>
        </button>
      </div>

      {editingId && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
        >
          <h3 className="text-base font-bold text-slate-900">
            {editingId === 'new' ? 'تعریف دسته‌بندی جدید' : 'ویرایش دسته‌بندی'}
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                عنوان دسته‌بندی
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                placeholder="مثال: گلدان‌های سرامیکی"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                رنگ راهنمای کاتالوگ
              </label>
              <div className="flex flex-wrap gap-2">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setColorKey(c.key)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      colorKey === c.key
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-xs"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">توضیحات</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              ذخیره دسته‌بندی
            </button>
          </div>
        </form>
      )}

      {/* Clickable Category Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const catProducts = products.filter((p) => p.categoryId === cat.id);
          const totalStock = catProducts.reduce((acc, p) => acc + Math.max(0, p.stock), 0);
          const isSelected = activeCategory?.id === cat.id;

          return (
            <div
              key={cat.id}
              onClick={() => setActiveCategoryId(cat.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveCategoryId(cat.id);
                }
              }}
              className={`flex cursor-pointer flex-col justify-between rounded-xl border bg-white p-5 transition-colors ${
                isSelected
                  ? 'border-emerald-700 ring-1 ring-emerald-700'
                  : 'border-slate-200 hover:border-slate-400'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-4 w-4 shrink-0 rounded-xs border border-black/10"
                      style={{ backgroundColor: cat.hex }}
                    />
                    <h3 className="text-base font-bold text-slate-900">{cat.name}</h3>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => startEdit(cat, e)}
                      className="cursor-pointer rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      title="ویرایش"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {!cat.isSystemDefault && catProducts.length === 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCategory(cat.id);
                        }}
                        className="cursor-pointer rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        title="حذف"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-2.5 text-xs leading-6 text-slate-600">
                  {cat.description || 'بدون توضیحات'}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span className="tabular-nums font-medium">
                  {formatPersianNumber(catProducts.length)} قلم کالا
                </span>
                <span className="tabular-nums text-slate-400">
                  مجموع موجودی: {formatPersianNumber(totalStock)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Related Products Panel for the Selected Category */}
      {activeCategory && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <span
                className="h-4 w-4 rounded-xs border border-black/10"
                style={{ backgroundColor: activeCategory.hex }}
              />
              <h2 className="text-base font-bold text-slate-900">
                محصولات مرتبط با «{activeCategory.name}» ({formatPersianNumber(relatedProducts.length)} قلم)
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onOpenCategoryInCatalog(activeCategory.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-900"
            >
              <span>نمایش با ابزارهای ویرایش گروهی در لیست محصولات</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>

          {relatedProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              در این دسته‌بندی هنوز محصولی ثبت نشده است.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-emerald-500"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(p)}
                    className="flex cursor-pointer items-center gap-3 text-right"
                  >
                    <ProductThumb
                      src={p.photoUrl}
                      alt={p.name}
                      className="h-12 w-12 rounded-md"
                      iconClassName="h-5 w-5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span dir="ltr" className="font-mono-code">
                          {p.code}
                        </span>
                        <span className="tabular-nums">
                          موجودی: {formatPersianNumber(p.stock)}
                        </span>
                      </div>
                      <div className="mt-1 line-clamp-2 font-semibold text-slate-900 hover:text-emerald-800">
                        {p.name}
                      </div>
                    </div>
                  </button>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                    <span className="tabular-nums font-bold text-emerald-800">
                      {formatPriceDisplay(p.priceRials, currencyUnit)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddToCart(p, false)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <ShoppingBag className="h-3 w-3" />
                      <span>افزودن به سبد</span>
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
