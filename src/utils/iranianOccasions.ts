import { IranianOccasion } from '../types';

export const JALALI_MONTH_NAMES: string[] = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export interface JalaliDateParts {
  year: number;
  month: number;
  day: number;
}

export function getJalaliParts(dateInput: Date | string = new Date()): JalaliDateParts {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(safeDate);

  const year = Number(parts.find((p) => p.type === 'year')?.value || 1405);
  const month = Number(parts.find((p) => p.type === 'month')?.value || 9);
  const day = Number(parts.find((p) => p.type === 'day')?.value || 1);
  return { year, month, day };
}

function jalaliDayOfYear(month: number, day: number): number {
  if (month <= 6) return (month - 1) * 31 + day;
  return 6 * 31 + (month - 7) * 30 + day;
}

export function daysUntilOccasion(
  occasion: IranianOccasion,
  nowParts: JalaliDateParts = getJalaliParts(),
): number {
  const todayDoy = jalaliDayOfYear(nowParts.month, nowParts.day);
  const targetDoy = jalaliDayOfYear(occasion.month, occasion.day);
  const diff = targetDoy - todayDoy;
  if (diff >= -occasion.durationDays && diff <= 30) {
    return diff;
  }
  if (todayDoy > 340 && targetDoy < 30) {
    return 365 - todayDoy + targetDoy;
  }
  return diff;
}

export const DEFAULT_IRANIAN_OCCASIONS: IranianOccasion[] = [
  {
    id: 'occ-nowruz',
    title: 'عید باستانی نوروز و سبزه بهاری',
    month: 1,
    day: 1,
    durationDays: 13,
    categoryHint: 'all',
    suggestedCodePrefix: 'NOWRUZ',
    suggestedDiscountPct: 15,
    recommendedAction: 'both',
    marketingTip: 'پیشنهاد فروش ویژه بذر سبزه، خاک برگ، گلدان‌های تزئینی و پکیج هدیه بهاری.',
  },
  {
    id: 'occ-sizdah',
    title: 'روز طبیعت (سیزده‌بدر)',
    month: 1,
    day: 13,
    durationDays: 3,
    categoryHint: 'cat-soil-mineral',
    suggestedCodePrefix: 'TABIAT',
    suggestedDiscountPct: 12,
    recommendedAction: 'special_offer',
    marketingTip: 'تخفیف خاک باغچه، بستر کاشت و نهال برای احیای طبیعت و فضای سبز.',
  },
  {
    id: 'occ-earth',
    title: 'روز جهانی زمین پاک',
    month: 2,
    day: 2,
    durationDays: 4,
    categoryHint: 'cat-composts',
    suggestedCodePrefix: 'ZAMIN',
    suggestedDiscountPct: 15,
    recommendedAction: 'both',
    marketingTip: 'کمپین کمپوست‌های ارگانیک، ورمی‌کمپوست و خاک‌های زیستی بدون مواد شیمیایی.',
  },
  {
    id: 'occ-teacher',
    title: 'روز معلم و هفته بزرگداشت آموزش',
    month: 2,
    day: 12,
    durationDays: 4,
    categoryHint: 'cat-pesticides-hormones',
    suggestedCodePrefix: 'MOALEM',
    suggestedDiscountPct: 12,
    recommendedAction: 'discount_code',
    marketingTip: 'ارائه کد تخفیف ویژه برای خرید هدیه گل و گیاه آپارتمانی و مکمل‌های تقویتی.',
  },
  {
    id: 'occ-shiraz',
    title: 'روز شیراز و فصل گل‌دهی بهاره',
    month: 2,
    day: 15,
    durationDays: 5,
    categoryHint: 'cat-fertilizers',
    suggestedCodePrefix: 'BAHAR',
    suggestedDiscountPct: 15,
    recommendedAction: 'both',
    marketingTip: 'فصل اوج کوددهی بهاره؛ فروش ویژه کودهای NPK و ریزمغذی‌های گل‌دهی.',
  },
  {
    id: 'occ-khordad-summer',
    title: 'آماده‌سازی گرمای تابستان و آبیاری',
    month: 3,
    day: 15,
    durationDays: 7,
    categoryHint: 'cat-soil-mineral',
    suggestedCodePrefix: 'TABESTAN',
    suggestedDiscountPct: 10,
    recommendedAction: 'special_offer',
    marketingTip: 'تخفیف پرلیت، کوکوپیت و نگهدارنده‌های رطوبت خاک برای کاهش تنش گرمایی گیاهان.',
  },
  {
    id: 'occ-tirgan',
    title: 'جشن تیرگان (بزرگداشت آب و سرسبزی)',
    month: 4,
    day: 13,
    durationDays: 4,
    categoryHint: 'cat-accessories',
    suggestedCodePrefix: 'TIRGAN',
    suggestedDiscountPct: 12,
    recommendedAction: 'discount_code',
    marketingTip: 'کمپین تجهیزات آبیاری قطره‌ای، سمپاش‌ها و ملزومات نگهداری تابستانه.',
  },
  {
    id: 'occ-mordad',
    title: 'مبارزه با آفات تابستانی و چله تموز',
    month: 5,
    day: 10,
    durationDays: 7,
    categoryHint: 'cat-pesticides-hormones',
    suggestedCodePrefix: 'TAMOOZ',
    suggestedDiscountPct: 15,
    recommendedAction: 'special_offer',
    marketingTip: 'اوج نیاز باغداران و منازل به قارچ‌کش، کنه‌کش و تقویتی ضدتنش گرما.',
  },
  {
    id: 'occ-shahrivar',
    title: 'فصل آماده‌سازی خاک پاییزه و کاشت چمن',
    month: 6,
    day: 20,
    durationDays: 7,
    categoryHint: 'cat-seeds-bulbs',
    suggestedCodePrefix: 'PAEEZ',
    suggestedDiscountPct: 12,
    recommendedAction: 'both',
    marketingTip: 'فروش ویژه بذر چمن، پیاز گل‌های پاییزه و بستر کشت برای بازگشت هوای خنک.',
  },
  {
    id: 'occ-mehregan',
    title: 'جشن مهرگان (جشن محصول و کشاورزی ایران)',
    month: 7,
    day: 10,
    durationDays: 5,
    categoryHint: 'all',
    suggestedCodePrefix: 'MEHR',
    suggestedDiscountPct: 15,
    recommendedAction: 'both',
    marketingTip: 'یکی از اصلی‌ترین مناسبت‌های کشاورزی ایران؛ صدور کد تخفیف روی کل سبد خرید.',
  },
  {
    id: 'occ-aban',
    title: 'اوج فصل کاشت پیاز گل و تعویض گلدان پاییزی',
    month: 8,
    day: 10,
    durationDays: 7,
    categoryHint: 'cat-pots-trays',
    suggestedCodePrefix: 'ABAN',
    suggestedDiscountPct: 12,
    recommendedAction: 'special_offer',
    marketingTip: 'فروش ویژه گلدان، سینی نشا و خاک آماده برای انتقال گیاهان پیش از سرما.',
  },
  {
    id: 'occ-haraj-azar',
    title: 'حراج بزرگ پاییزی و جمع‌بندی فصل کشاورزی',
    month: 9,
    day: 5,
    durationDays: 5,
    categoryHint: 'all',
    suggestedCodePrefix: 'HARAJ',
    suggestedDiscountPct: 15,
    recommendedAction: 'special_offer',
    marketingTip: 'تصفیه اقلام پاییزی و تخفیف روی کالاهای دارای موجودی بالا در انبار.',
  },
  {
    id: 'occ-yalda',
    title: 'شب یلدا (جشن چله و طولانی‌ترین شب سال)',
    month: 9,
    day: 30,
    durationDays: 5,
    categoryHint: 'all',
    suggestedCodePrefix: 'YALDA',
    suggestedDiscountPct: 15,
    recommendedAction: 'both',
    marketingTip: 'کمپین ویژه شب یلدا: صدور کد تخفیف یلدایی + تخفیف روی پکیج گلدان، خاک و بذرهای آپارتمانی.',
  },
  {
    id: 'occ-dey-winter',
    title: 'شروع دی‌ماه و مراقبت گلخانه‌ای زمستان',
    month: 10,
    day: 1,
    durationDays: 7,
    categoryHint: 'cat-fertilizers',
    suggestedCodePrefix: 'ZEMESTAN',
    suggestedDiscountPct: 12,
    recommendedAction: 'both',
    marketingTip: 'تقویت ریشه و حفظ گرمای خاک در فصل سرما با هیومیک اسید و کودهای پتاس بالا.',
  },
  {
    id: 'occ-bahman-sadeh',
    title: 'جشن سده و سپندارمذگان (هدیه گیاهان آپارتمانی)',
    month: 11,
    day: 10,
    durationDays: 19,
    categoryHint: 'cat-pots-trays',
    suggestedCodePrefix: 'SEPAN',
    suggestedDiscountPct: 15,
    recommendedAction: 'both',
    marketingTip: 'پیشنهاد پکیج گلدان فانتزی و گیاه آپارتمانی به همراه کد تخفیف مناسبتی.',
  },
  {
    id: 'occ-derakhtkari',
    title: 'روز درختکاری و هفته منابع طبیعی (۱۵ اسفند)',
    month: 12,
    day: 15,
    durationDays: 7,
    categoryHint: 'cat-composts',
    suggestedCodePrefix: 'DERAKHT',
    suggestedDiscountPct: 20,
    recommendedAction: 'both',
    marketingTip: 'طلایی‌ترین هفته فروش در سال؛ تخفیف ۲۰٪ روی کود دامی، ورمی‌کمپوست، خاک و نهال.',
  },
  {
    id: 'occ-esfand-nowruz',
    title: 'جشنواره خرید آخر سال و استقبال از بهار',
    month: 12,
    day: 24,
    durationDays: 6,
    categoryHint: 'all',
    suggestedCodePrefix: 'ESFAND',
    suggestedDiscountPct: 15,
    recommendedAction: 'both',
    marketingTip: 'فروش ویژه خانه‌تکانی سبز، تعویض خاک و آماده‌سازی تراس و باغچه برای سال جدید.',
  },
];

export interface OccasionSuggestion {
  occasion: IranianOccasion;
  daysRemaining: number;
  urgencyLabel: string;
}

export function getMonthlyOccasionSuggestions(
  occasions: IranianOccasion[],
  nowParts: JalaliDateParts = getJalaliParts(),
): OccasionSuggestion[] {
  const results: OccasionSuggestion[] = [];

  for (const occ of occasions) {
    if (occ.dismissedForYear === nowParts.year) continue;
    const diff = daysUntilOccasion(occ, nowParts);
    const sameMonth = occ.month === nowParts.month;
    const isNearUpcoming = diff >= -occ.durationDays && diff <= 21;
    if (!sameMonth && !isNearUpcoming) continue;

    let urgencyLabel = `${occ.day} ${JALALI_MONTH_NAMES[occ.month - 1]}`;
    if (diff === 0) urgencyLabel = 'امروز (فعال)';
    else if (diff > 0 && diff <= 7) urgencyLabel = `${diff} روز مانده (فرصت طلایی)`;
    else if (diff < 0 && diff >= -occ.durationDays) urgencyLabel = 'در بازه اجرایی مناسبت';
    else if (sameMonth) urgencyLabel = `مناسبت ${JALALI_MONTH_NAMES[occ.month - 1]}`;

    results.push({
      occasion: occ,
      daysRemaining: diff,
      urgencyLabel,
    });
  }

  return results.sort((a, b) => Math.abs(a.daysRemaining) - Math.abs(b.daysRemaining));
}
