import basalamSeedRaw from '../data/basalamSeed.json';
import { BASELINE_24_AZAR_RATE } from '../data/exchangeRateSeed';
import { DEFAULT_CATEGORIES, PDF_24_AZAR_CATALOG } from '../data/pdfCatalogSeed';
import {
  BasalamSyncProduct,
  Product,
  ProductCategory,
  PriceChangeRecord,
} from '../types';

const basalamSeed = basalamSeedRaw as BasalamSyncProduct[];

export function normalizePersianText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u200c\s\-_()/،.؛:«»"'٪%]+/g, ' ')
    .trim();
}

export function inferCategoryFromBasalam(title: string, categoryTitle: string): string {
  const txt = normalizePersianText(`${title} ${categoryTitle}`);
  if (
    txt.includes('سنگ') ||
    txt.includes('شن') ||
    txt.includes('ماسه') ||
    txt.includes('صدف') ||
    txt.includes('قلوه')
  ) {
    return 'cat-stones';
  }
  if (
    txt.includes('بذر') ||
    txt.includes('دانه') ||
    txt.includes('تخم')
  ) {
    return 'cat-seeds';
  }
  if (
    txt.includes('سم') ||
    txt.includes('حشره') ||
    txt.includes('قارچ') ||
    txt.includes('علف') ||
    txt.includes('کنه') ||
    txt.includes('ولک') ||
    txt.includes('گوگرد') ||
    txt.includes('هرس') ||
    txt.includes('صابون') ||
    txt.includes('آفت') ||
    txt.includes('موش') ||
    txt.includes('سوسک')
  ) {
    return 'cat-pesticides';
  }
  if (
    txt.includes('قیچی') ||
    txt.includes('سمپاش') ||
    txt.includes('سم پاش') ||
    txt.includes('بیلچه') ||
    txt.includes('اره') ||
    txt.includes('دستکش') ||
    txt.includes('سینی') ||
    txt.includes('کیسه') ||
    txt.includes('چسب') ||
    txt.includes('گلدان') ||
    txt.includes('هیدروپونیک') ||
    txt.includes('پشم سنگ') ||
    txt.includes('خاک ژله')
  ) {
    return 'cat-tools';
  }
  if (
    txt.includes('کود') ||
    txt.includes('جلبک') ||
    txt.includes('اسید') ||
    txt.includes('هیومیک') ||
    txt.includes('فولوی') ||
    txt.includes('آمینو') ||
    txt.includes('هوموس') ||
    txt.includes('کلات') ||
    txt.includes('آهن') ||
    txt.includes('پتاس') ||
    txt.includes('فسفات') ||
    txt.includes('اوره') ||
    txt.includes('میکرو') ||
    txt.includes('npk') ||
    txt.includes('20-20-20') ||
    txt.includes('۲۰-۲۰-۲۰') ||
    txt.includes('ریشه زا')
  ) {
    return 'cat-fertilizers';
  }
  return 'cat-composts';
}

function tokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(normalizePersianText(a).split(' ').filter((w) => w.length > 1));
  const tokensB = new Set(normalizePersianText(b).split(' ').filter((w) => w.length > 1));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let overlap = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) overlap++;
  }
  return overlap / Math.max(tokensA.size, tokensB.size);
}

export function roundToCleanPriceRials(rials: number): number {
  if (rials <= 0) return 0;
  if (rials < 50000) return Math.round(rials / 100) * 100;
  if (rials < 1000000) return Math.round(rials / 1000) * 1000;
  return Math.round(rials / 10000) * 10000;
}

export function buildInitialCatalog(): {
  categories: ProductCategory[];
  products: Product[];
  priceHistory: PriceChangeRecord[];
} {
  const usdBase = BASELINE_24_AZAR_RATE.usdRials;
  const usdtBase = BASELINE_24_AZAR_RATE.usdtRials;
  const nowIso = new Date().toISOString();

  const usedBasalamIds = new Set<number>();

  // 1. Start with all 249 items from the 24 Azar PDF (prices strictly anchored to 24 Azar!)
  const products: Product[] = PDF_24_AZAR_CATALOG.map((item) => {
    // Try matching best Basalam item (to enrich description, photo, basalamUrl & basalamPrice comparison)
    let bestMatch: BasalamSyncProduct | null = null;
    let bestScore = 0;
    for (const bp of basalamSeed) {
      if (usedBasalamIds.has(bp.basalamId)) continue;
      const score = tokenSimilarity(item.name, bp.name);
      if (score >= 0.72 && score > bestScore) {
        bestScore = score;
        bestMatch = bp;
      }
    }

    if (bestMatch) {
      usedBasalamIds.add(bestMatch.basalamId);
    }

    const priceRials = item.priceRials;
    const usdEq = priceRials > 0 ? Number((priceRials / usdBase).toFixed(4)) : 0;
    const usdtEq = priceRials > 0 ? Number((priceRials / usdtBase).toFixed(4)) : 0;

    return {
      id: `pdf-${item.rowNumber}-${item.code}`,
      rowNumber: item.rowNumber,
      code: item.code,
      name: item.name,
      categoryId: item.categoryId,
      stock: item.stock,
      priceRials,
      base24AzarPriceRials: priceRials,
      usdEquivalent: usdEq,
      usdtEquivalent: usdtEq,
      currencyIndexed: priceRials > 0,
      description: bestMatch?.description || `${item.name} — کد کالا ${item.code} (کاتالوگ رسمی ۲۴ آذر شرکت خاک دانه)`,
      unitLabel: item.unitLabel,
      source: bestMatch ? 'merged' : 'pdf_24_azar',
      basalamId: bestMatch?.basalamId,
      basalamUrl: bestMatch?.basalamUrl,
      basalamPriceRials: bestMatch?.priceRials,
      basalamStock: bestMatch?.stock,
      basalamCategory: bestMatch?.categoryTitle,
      basalamDescription: bestMatch?.description,
      photoUrl: bestMatch?.photo,
      lastSyncedAt: bestMatch ? nowIso : undefined,
      updatedAt: nowIso,
    };
  });

  // 2. Import remaining Basalam products from basalam.com/khakdaneh that are not duplicates of PDF rows
  let basalamRowIdx = 1;
  for (const bp of basalamSeed) {
    if (usedBasalamIds.has(bp.basalamId)) continue;
    const catId = inferCategoryFromBasalam(bp.name, bp.categoryTitle);
    const priceRials = bp.priceRials || 0;
    products.push({
      id: `bs-${bp.basalamId}`,
      code: `BS-${bp.basalamId}`,
      name: bp.name,
      categoryId: catId,
      stock: bp.stock ?? 0,
      priceRials,
      base24AzarPriceRials: priceRials,
      usdEquivalent: priceRials > 0 ? Number((priceRials / usdBase).toFixed(4)) : 0,
      usdtEquivalent: priceRials > 0 ? Number((priceRials / usdtBase).toFixed(4)) : 0,
      currencyIndexed: priceRials > 0,
      description: bp.description || `${bp.name} — وارد شده از غرفه باسلام خاک دانه`,
      unitLabel: bp.weightGrams ? `${Math.round(bp.weightGrams / 1000) || bp.weightGrams} ${bp.weightGrams >= 1000 ? 'کیلوگرم' : 'گرم'}` : 'عدد / بسته',
      source: 'basalam',
      basalamId: bp.basalamId,
      basalamUrl: bp.basalamUrl,
      basalamPriceRials: bp.priceRials,
      basalamStock: bp.stock,
      basalamCategory: bp.categoryTitle,
      basalamDescription: bp.description,
      photoUrl: bp.photo,
      lastSyncedAt: nowIso,
      updatedAt: bp.updatedAt || nowIso,
    });
    basalamRowIdx++;
  }

  const priceHistory: PriceChangeRecord[] = [
    {
      id: 'init-24-azar',
      productId: 'catalog-batch',
      productCode: 'PDF-1405-09-24',
      productName: `بارگذاری اولیه ${PDF_24_AZAR_CATALOG.length} قلم کاتالوگ ۲۴ آذر و ${basalamRowIdx - 1} محصول باسلام`,
      oldPriceRials: 0,
      newPriceRials: 0,
      changePercent: 0,
      reason: 'initial_import',
      reasonLabel: 'ثبت مبنای قیمت ۲۴ آذر و باسلام',
      appliedRateRials: usdBase,
      createdAt: nowIso,
      createdAtJalali: '1405/09/24',
    },
  ];

  return {
    categories: DEFAULT_CATEGORIES,
    products,
    priceHistory,
  };
}
