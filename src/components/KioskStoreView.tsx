import {
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  FileText,
  Flame,
  Heart,
  LayoutGrid,
  List,
  LogIn,
  MapPin,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  CurrencyDisplayUnit,
  Customer,
  DiscountCode,
  InvoiceItem,
  PaymentMethod,
  Product,
  ProductCategory,
  SalesInvoice,
  ServiceAppointment,
  ServiceAppointmentStatus,
  ServiceAppointmentType,
} from '../types';
import { isValidIranianMobile, normalizeIranianMobile } from '../utils/auth';
import {
  formatJalaliDateOnly,
  formatJalaliDateTime,
  formatPersianNumber,
  formatPriceDisplay,
  toEnglishDigits,
} from '../utils/formatters';
import {
  getDiscountPercent,
  getEffectivePriceRials,
  getProductSalesStats,
  isProductSpecialOffer,
} from '../utils/pricing';
import { ProductThumb } from './ProductThumb';
import { CartItem } from '../types';

type StoreSortOption =
  | 'featured'
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'stock_desc';

interface KioskStoreViewProps {
  products: Product[];
  categories: ProductCategory[];
  customers: Customer[];
  invoices: SalesInvoice[];
  appointments: ServiceAppointment[];
  discountCodes: DiscountCode[];
  cart: CartItem[];
  currencyUnit: CurrencyDisplayUnit;
  companyCardNumber: string;
  companyCardOwner: string;
  companyBankName: string;
  activeCustomerMobile?: string;
  activeCustomerName?: string;
  onChangeCurrencyUnit: (unit: CurrencyDisplayUnit) => void;
  onUpdateCart: (cart: CartItem[]) => void;
  onCreateKioskInvoice: (payload: {
    customerName: string;
    customerMobile: string;
    items: InvoiceItem[];
    discountRials?: number;
    promoCodeUsed?: string;
    paymentMethod: PaymentMethod;
    paymentRef?: string;
    cardLast4?: string;
    notes?: string;
  }) => SalesInvoice;
  onCreateAppointment: (payload: {
    serviceType: ServiceAppointmentType;
    customerName: string;
    customerMobile: string;
    preferredDateJalali: string;
    timeSlot: string;
    visitLocation: 'in_store' | 'on_site';
    plantName: string;
    potSizeOrCount: string;
    symptomsOrNotes?: string;
    estimatedFeeRials: number;
  }) => ServiceAppointment;
  onSaveAbandonedCart?: (
    cart: CartItem[],
    customerMobile: string,
    customerName?: string,
  ) => void;
  onOpenStaffLogin: () => void;
}

const KIOSK_PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'pos',
    label: 'پرداخت در صندوق فروشگاه (کارتخوان / نقدی)',
    subtitle: 'فاکتور صادر شده و هنگام تحویل کالا در صندوق تسویه می‌شود',
  },
  {
    id: 'card_transfer',
    label: 'واریز کارت به کارت',
    subtitle: 'واریز به شماره کارت شرکت خاک دانه و ثبت شماره پیگیری',
  },
  {
    id: 'online_gateway',
    label: 'پرداخت اینترنتی / درگاه آنلاین',
    subtitle: 'تسویه آنی و صدور فاکتور پرداخت‌شده',
  },
];

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدی در صندوق',
  pos: 'کارتخوان صندوق (POS)',
  card_transfer: 'واریز کارت به کارت',
  online_gateway: 'پرداخت آنلاین',
  credit_check: 'اعتباری / چکی',
};

const TIME_SLOTS = [
  '۰۹:۰۰ تا ۱۱:۰۰',
  '۱۱:۰۰ تا ۱۳:۰۰',
  '۱۶:۰۰ تا ۱۸:۰۰',
  '۱۸:۰۰ تا ۲۰:۰۰',
];

const APPOINTMENT_STATUS_LABELS: Record<ServiceAppointmentStatus, string> = {
  pending: 'ثبت‌شده (در انتظار تایید)',
  confirmed: 'تایید و رزرو نهایی',
  completed: 'انجام شده',
  cancelled: 'لغو شده',
};

const PLANT_TYPE_PRESETS = [
  'فیکوس و بنسای',
  'سانسوریا و زامیفولیا',
  'کاکتوس و ساکولنت',
  'آپارتمانی برگ‌دار',
  'گل‌دار و باغچه‌ای',
  'سایر گیاهان',
];

const POT_SIZE_PRESETS = [
  '۱ گلدان کوچک',
  '۱ گلدان متوسط',
  '۱ گلدان بزرگ',
  '۲ تا ۳ گلدان',
  '۴ گلدان و بیشتر',
];

const REPOTTING_NOTE_CHIPS = [
  'خاک کوکوپیت و پرلیت',
  'خاک کاکتوس و ساکولنت',
  'پوکه لیکاپون کف گلدان',
  'گلدان سایز بزرگ‌تر',
  'بررسی سلامت ریشه',
  'کود تقویتی همراه تعویض',
];

const CHECKUP_SYMPTOM_CHIPS = [
  'زردی برگ‌ها',
  'ریزش برگ',
  'لکه قارچی / سوختگی',
  'شپشک / آفت',
  'پوسیدگی ریشه',
  'توقف رشد گیاه',
];

const PRICE_RANGE_PRESETS: {
  id: string;
  label: string;
  minRials: number;
  maxRials: number;
}[] = [
  { id: 'all', label: 'همه قیمت‌ها', minRials: 0, maxRials: 0 },
  { id: 'under_100k', label: 'تا ۱۰۰ هزار تومان', minRials: 0, maxRials: 1000000 },
  { id: '100k_500k', label: '۱۰۰ تا ۵۰۰ هزار تومان', minRials: 1000000, maxRials: 5000000 },
  { id: 'over_500k', label: 'بالای ۵۰۰ هزار تومان', minRials: 5000000, maxRials: 0 },
];

const SERVICE_CATALOG: {
  id: ServiceAppointmentType;
  title: string;
  shortTitle: string;
  subtitle: string;
  feeInStoreRials: number;
  feeOnSiteRials: number;
}[] = [
  {
    id: 'repotting',
    title: 'تعیین وقت تعویض گلدان',
    shortTitle: 'تعویض گلدان',
    subtitle:
      'تعویض خاک استاندارد، اصلاح زهکش کف گلدان، بررسی سلامت ریشه و انتقال اصولی گیاه به گلدان جدید',
    feeInStoreRials: 1500000,
    feeOnSiteRials: 3500000,
  },
  {
    id: 'plant_checkup',
    title: 'تعیین وقت معاینه گیاه',
    shortTitle: 'معاینه گیاه',
    subtitle:
      'بررسی تخصصی آفات و بیماری‌های قارچی، تشخیص علت زردی یا ریزش برگ و ارائه نسخه تغذیه و کوددهی',
    feeInStoreRials: 1000000,
    feeOnSiteRials: 2800000,
  },
];

function getUpcomingJalaliDays(
  count = 7,
): { value: string; weekday: string; dayMonth: string; isToday: boolean }[] {
  const days: { value: string; weekday: string; dayMonth: string; isToday: boolean }[] = [];
  const weekdayFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long' });
  const dayMonthFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    day: 'numeric',
    month: 'long',
  });
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.now() + i * 86400000);
    const jalaliStr = formatJalaliDateOnly(dt.toISOString());
    days.push({
      value: jalaliStr,
      weekday: i === 0 ? 'امروز' : i === 1 ? 'فردا' : weekdayFmt.format(dt),
      dayMonth: dayMonthFmt.format(dt),
      isToday: i === 0,
    });
  }
  return days;
}

export function KioskStoreView({
  products,
  categories,
  customers,
  invoices,
  appointments,
  discountCodes,
  cart,
  currencyUnit,
  companyCardNumber,
  companyCardOwner,
  companyBankName,
  activeCustomerMobile = '',
  activeCustomerName = '',
  onChangeCurrencyUnit,
  onUpdateCart,
  onCreateKioskInvoice,
  onCreateAppointment,
  onSaveAbandonedCart,
  onOpenStaffLogin,
}: KioskStoreViewProps) {
  const [viewMode, setViewMode] = useState<'shop' | 'services' | 'favorites' | 'my_invoices'>('shop');
  const [showcaseFilter, setShowcaseFilter] = useState<'all' | 'bestsellers' | 'special_offers'>('all');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<StoreSortOption>('featured');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [onlyWithPhoto, setOnlyWithPhoto] = useState(false);
  const [pricePresetId, setPricePresetId] = useState<string>('all');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 24;

  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Deferred Customer Identification (only requested at final confirmation)
  const [customerName, setCustomerName] = useState(activeCustomerName);
  const [customerMobile, setCustomerMobile] = useState(activeCustomerMobile);
  const [editingIdentity, setEditingIdentity] = useState(!activeCustomerMobile);
  const [checkoutError, setCheckoutError] = useState('');
  const [lookupMobileInput, setLookupMobileInput] = useState(activeCustomerMobile);

  React.useEffect(() => {
    if (
      onSaveAbandonedCart &&
      customerMobile &&
      isValidIranianMobile(customerMobile) &&
      cart.length > 0
    ) {
      onSaveAbandonedCart(cart, customerMobile, customerName);
    }
  }, [cart, customerMobile, customerName]);

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<DiscountCode | null>(null);
  const [promoError, setPromoError] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pos');
  const [paymentRef, setPaymentRef] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [copiedCard, setCopiedCard] = useState(false);
  const [notes, setNotes] = useState('');
  const [issuedInvoice, setIssuedInvoice] = useState<SalesInvoice | null>(null);

  // Tap-First Service Appointment Booking State
  const upcomingDays = useMemo(() => getUpcomingJalaliDays(7), []);
  const [serviceType, setServiceType] = useState<ServiceAppointmentType>('repotting');
  const [visitLocation, setVisitLocation] = useState<'in_store' | 'on_site'>('in_store');
  const [preferredDate, setPreferredDate] = useState<string>(upcomingDays[0]?.value || '1405/09/28');
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[0]);
  const [selectedPlantPreset, setSelectedPlantPreset] = useState<string>(PLANT_TYPE_PRESETS[0]);
  const [customPlantName, setCustomPlantName] = useState('');
  const [potSizeOrCount, setPotSizeOrCount] = useState<string>(POT_SIZE_PRESETS[1]);
  const [selectedNoteChips, setSelectedNoteChips] = useState<string[]>([]);
  const [extraServiceNote, setExtraServiceNote] = useState('');
  const [showExtraNoteInput, setShowExtraNoteInput] = useState(false);
  const [serviceError, setServiceError] = useState('');
  const [bookedAppointment, setBookedAppointment] = useState<ServiceAppointment | null>(null);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const { salesByProductId, bestSellerIds } = useMemo(
    () => getProductSalesStats(products, invoices),
    [products, invoices],
  );

  const specialOffersCount = useMemo(
    () => products.filter((p) => p.priceRials > 0 && isProductSpecialOffer(p)).length,
    [products],
  );

  const bestSellersCount = useMemo(
    () => products.filter((p) => p.priceRials > 0 && bestSellerIds.has(p.id)).length,
    [products, bestSellerIds],
  );

  const activePublicPromoCodes = useMemo(
    () => discountCodes.filter((d) => d.active),
    [discountCodes],
  );

  const toRials = (val: string) => {
    const num = Number(toEnglishDigits(val).replace(/[,،\s]/g, '')) || 0;
    return num > 0 ? (currencyUnit === 'toman' ? num * 10 : num) : 0;
  };

  const activePreset = PRICE_RANGE_PRESETS.find((pr) => pr.id === pricePresetId);
  const minRials = toRials(minPriceInput) || activePreset?.minRials || 0;
  const maxRials = toRials(maxPriceInput) || activePreset?.maxRials || 0;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.priceRials <= 0) return false;
      const effectivePrice = getEffectivePriceRials(p);
      if (viewMode === 'favorites' && !favoriteIds.has(p.id)) return false;
      if (viewMode === 'shop' && showcaseFilter === 'special_offers' && !isProductSpecialOffer(p)) {
        return false;
      }
      if (viewMode === 'shop' && showcaseFilter === 'bestsellers' && !bestSellerIds.has(p.id)) {
        return false;
      }
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (onlyAvailable && p.stock <= 0) return false;
      if (onlyWithPhoto && !p.photoUrl) return false;
      if (minRials > 0 && effectivePrice < minRials) return false;
      if (maxRials > 0 && effectivePrice > maxRials) return false;
      if (q) {
        const hay = `${p.name} ${p.code} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'price_asc') return getEffectivePriceRials(a) - getEffectivePriceRials(b);
      if (sortBy === 'price_desc') return getEffectivePriceRials(b) - getEffectivePriceRials(a);
      if (sortBy === 'stock_desc') return b.stock - a.stock;
      if (sortBy === 'newest') {
        const tDiff =
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        if (tDiff !== 0) return tDiff;
        return (b.basalamId || 0) - (a.basalamId || 0);
      }
      if (showcaseFilter === 'bestsellers') {
        const qa = salesByProductId.get(a.id)?.qty || 0;
        const qb = salesByProductId.get(b.id)?.qty || 0;
        if (qa !== qb) return qb - qa;
      }
      const aSpecial = isProductSpecialOffer(a) ? 1 : 0;
      const bSpecial = isProductSpecialOffer(b) ? 1 : 0;
      if (aSpecial !== bSpecial) return bSpecial - aSpecial;
      const aHasPhoto = a.photoUrl ? 1 : 0;
      const bHasPhoto = b.photoUrl ? 1 : 0;
      if (aHasPhoto !== bHasPhoto) return bHasPhoto - aHasPhoto;
      const aInStock = a.stock > 0 ? 1 : 0;
      const bInStock = b.stock > 0 ? 1 : 0;
      if (aInStock !== bInStock) return bInStock - aInStock;
      return (a.rowNumber || 9999) - (b.rowNumber || 9999);
    });
    return sorted;
  }, [
    products,
    viewMode,
    showcaseFilter,
    favoriteIds,
    bestSellerIds,
    salesByProductId,
    selectedCategory,
    onlyAvailable,
    onlyWithPhoto,
    minRials,
    maxRials,
    search,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageProducts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, safePage]);

  const relatedForDetail = useMemo(() => {
    if (!detailProduct) return [];
    return products
      .filter(
        (p) =>
          p.categoryId === detailProduct.categoryId &&
          p.id !== detailProduct.id &&
          p.priceRials > 0,
      )
      .slice(0, 4);
  }, [products, detailProduct]);

  const photosCount = useMemo(
    () => products.filter((p) => p.priceRials > 0 && Boolean(p.photoUrl)).length,
    [products],
  );

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotalRials = cart.reduce((sum, item) => {
    const p = productMap.get(item.productId);
    const unit = p ? getEffectivePriceRials(p) : item.unitPriceRials;
    return sum + unit * item.quantity;
  }, 0);

  const promoEligibleRials = useMemo(() => {
    if (!appliedPromo) return 0;
    if (!appliedPromo.categoryId || appliedPromo.categoryId === 'all') {
      return cartSubtotalRials;
    }
    return cart.reduce((sum, item) => {
      const p = productMap.get(item.productId);
      if (!p || p.categoryId !== appliedPromo.categoryId) return sum;
      return sum + getEffectivePriceRials(p) * item.quantity;
    }, 0);
  }, [appliedPromo, cart, cartSubtotalRials, productMap]);

  const promoDiscountRials = useMemo(() => {
    if (!appliedPromo || promoEligibleRials < (appliedPromo.minOrderRials || 0)) return 0;
    return Math.round((promoEligibleRials * appliedPromo.discountPercent) / 100);
  }, [appliedPromo, promoEligibleRials]);

  const cartPayableRials = Math.max(0, cartSubtotalRials - promoDiscountRials);

  const normalizedCheckoutMobile = normalizeIranianMobile(customerMobile);
  const matchedCustomerOnCheckout = isValidIranianMobile(customerMobile)
    ? customers.find((c) => normalizeIranianMobile(c.phone) === normalizedCheckoutMobile)
    : undefined;

  const lookupNormalized = normalizeIranianMobile(lookupMobileInput);
  const myInvoices = useMemo(() => {
    if (!isValidIranianMobile(lookupNormalized)) return [];
    return invoices.filter(
      (inv) => normalizeIranianMobile(inv.customerPhone) === lookupNormalized,
    );
  }, [invoices, lookupNormalized]);

  const myAppointments = useMemo(() => {
    if (!isValidIranianMobile(lookupNormalized)) return [];
    return appointments.filter(
      (app) => normalizeIranianMobile(app.customerPhone) === lookupNormalized,
    );
  }, [appointments, lookupNormalized]);

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addToCart = (product: Product) => {
    const unitPrice = getEffectivePriceRials(product);
    const existing = cart.find((c) => c.productId === product.id);
    if (existing) {
      onUpdateCart(
        cart.map((c) =>
          c.productId === product.id
            ? { ...c, quantity: c.quantity + 1, unitPriceRials: unitPrice }
            : c,
        ),
      );
    } else {
      onUpdateCart([
        ...cart,
        { productId: product.id, quantity: 1, unitPriceRials: unitPrice },
      ]);
    }
  };

  const setCartQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      onUpdateCart(cart.filter((c) => c.productId !== productId));
    } else {
      onUpdateCart(
        cart.map((c) => (c.productId === productId ? { ...c, quantity: qty } : c)),
      );
    }
  };

  const handleApplyPromoCode = (rawCode?: string) => {
    setPromoError('');
    const target = (rawCode ?? promoCodeInput).trim().toUpperCase();
    if (!target) {
      setAppliedPromo(null);
      return;
    }
    const found = discountCodes.find((d) => d.active && d.code.toUpperCase() === target);
    if (!found) {
      setPromoError('کد تخفیف وارد شده معتبر یا فعال نیست.');
      setAppliedPromo(null);
      return;
    }
    if (found.minOrderRials > 0 && cartSubtotalRials < found.minOrderRials) {
      setPromoError(
        `حداقل مبلغ سبد برای این کد ${formatPriceDisplay(found.minOrderRials, currencyUnit)} است.`,
      );
      return;
    }
    setPromoCodeInput(found.code);
    setAppliedPromo(found);
  };

  const handleCopyCard = () => {
    const rawDigits = toEnglishDigits(companyCardNumber).replace(/-/g, '');
    navigator.clipboard?.writeText(rawDigits).catch(() => {});
    setCopiedCard(true);
    setTimeout(() => setCopiedCard(false), 2000);
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');
    if (cart.length === 0) return;

    const cleanName = customerName.trim() || matchedCustomerOnCheckout?.name || '';
    if (!cleanName) {
      setCheckoutError('لطفاً نام و نام خانوادگی خود را وارد کنید.');
      setEditingIdentity(true);
      return;
    }
    if (!isValidIranianMobile(customerMobile)) {
      setCheckoutError('لطفاً شماره موبایل معتبر ۱۱ رقمی (شروع با ۰۹) وارد کنید.');
      setEditingIdentity(true);
      return;
    }
    if (paymentMethod === 'card_transfer' && !paymentRef.trim()) {
      setCheckoutError('برای واریز کارت به کارت، شماره پیگیری تراکنش را وارد کنید.');
      return;
    }

    const items: InvoiceItem[] = cart
      .map((c) => {
        const p = productMap.get(c.productId);
        if (!p) return null;
        const unitPrice = getEffectivePriceRials(p);
        return {
          productId: p.id,
          productCode: p.code,
          productName: p.name,
          unitLabel: p.unitLabel,
          quantity: c.quantity,
          unitPriceRials: unitPrice,
          lineTotalRials: unitPrice * c.quantity,
        };
      })
      .filter((x): x is InvoiceItem => Boolean(x));

    const invoice = onCreateKioskInvoice({
      customerName: cleanName,
      customerMobile: normalizedCheckoutMobile,
      items,
      discountRials: promoDiscountRials,
      promoCodeUsed: promoDiscountRials > 0 ? appliedPromo?.code : undefined,
      paymentMethod,
      paymentRef: paymentRef.trim() || undefined,
      cardLast4: cardLast4.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    setLookupMobileInput(normalizedCheckoutMobile);
    setEditingIdentity(false);
    setAppliedPromo(null);
    setPromoCodeInput('');
    setPaymentRef('');
    setCardLast4('');
    setNotes('');
    setMobileCartOpen(false);
    setIssuedInvoice(invoice);
  };

  const selectedServiceMeta =
    SERVICE_CATALOG.find((s) => s.id === serviceType) || SERVICE_CATALOG[0];
  const estimatedServiceFeeRials =
    visitLocation === 'in_store'
      ? selectedServiceMeta.feeInStoreRials
      : selectedServiceMeta.feeOnSiteRials;

  const toggleNoteChip = (chip: string) => {
    setSelectedNoteChips((prev) =>
      prev.includes(chip) ? prev.filter((x) => x !== chip) : [...prev, chip],
    );
  };

  const handleBookAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    setServiceError('');
    const cleanName = customerName.trim() || matchedCustomerOnCheckout?.name || '';
    if (!cleanName) {
      setServiceError('لطفاً نام و نام خانوادگی خود را وارد کنید.');
      setEditingIdentity(true);
      return;
    }
    if (!isValidIranianMobile(customerMobile)) {
      setServiceError('لطفاً شماره موبایل معتبر ۱۱ رقمی (شروع با ۰۹) وارد کنید.');
      setEditingIdentity(true);
      return;
    }

    const finalPlantName =
      selectedPlantPreset === 'سایر گیاهان'
        ? customPlantName.trim() || 'سایر گیاهان آپارتمانی'
        : customPlantName.trim() || selectedPlantPreset;

    const combinedNotes = [...selectedNoteChips, extraServiceNote.trim()]
      .filter(Boolean)
      .join(' · ');

    const created = onCreateAppointment({
      serviceType,
      customerName: cleanName,
      customerMobile: normalizedCheckoutMobile,
      preferredDateJalali: preferredDate,
      timeSlot,
      visitLocation,
      plantName: finalPlantName,
      potSizeOrCount,
      symptomsOrNotes: combinedNotes || undefined,
      estimatedFeeRials: estimatedServiceFeeRials,
    });

    setLookupMobileInput(normalizedCheckoutMobile);
    setEditingIdentity(false);
    setCustomPlantName('');
    setSelectedNoteChips([]);
    setExtraServiceNote('');
    setBookedAppointment(created);
  };

  const renderCartFormContent = () => (
    <form onSubmit={handleCheckout} className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <span className="relative inline-flex items-center">
              <ShoppingBag className="h-4 w-4 text-emerald-700" />
              {totalCartItems > 0 && (
                <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white" />
              )}
            </span>
            <span>سبد خرید ({formatPersianNumber(totalCartItems)} قلم)</span>
          </h2>
          <div className="mt-0.5 text-[11px] text-slate-500">
            مشخصات خریدار تنها هنگام صدور فاکتور دریافت می‌شود
          </div>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onUpdateCart([]);
              setAppliedPromo(null);
            }}
            className="min-h-[36px] cursor-pointer px-2 text-xs font-medium text-red-600 hover:text-red-800"
          >
            خالی کردن
          </button>
        )}
      </div>

      {/* Cart Items */}
      <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
        {cart.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            سبد خرید خالی است. با لمس دکمه «افزودن» روی کالاها، سفارش خود را بسازید.
          </div>
        ) : (
          cart.map((item) => {
            const prod = productMap.get(item.productId);
            if (!prod) return null;
            const effectiveUnit = getEffectivePriceRials(prod);
            const discPct = getDiscountPercent(prod);
            return (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-2.5 p-3 text-xs"
              >
                <ProductThumb
                  src={prod.photoUrl}
                  alt={prod.name}
                  className="h-11 w-11 rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-slate-900">{prod.name}</div>
                  <div className="tabular-nums mt-0.5 text-[11px] text-slate-500">
                    {formatPriceDisplay(effectiveUnit, currencyUnit)} ×{' '}
                    {formatPersianNumber(item.quantity)}
                    {discPct > 0 && (
                      <span className="mr-1.5 text-red-600">({formatPersianNumber(discPct)}٪ تخفیف)</span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCartQty(item.productId, item.quantity - 1)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
                    aria-label="کاهش تعداد"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="tabular-nums w-6 text-center text-xs font-bold">
                    {formatPersianNumber(item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCartQty(item.productId, item.quantity + 1)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
                    aria-label="افزایش تعداد"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCartQty(item.productId, 0)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center text-slate-400 hover:text-red-600"
                    aria-label="حذف کالا"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Deferred Minimal Customer Name + Mobile */}
      {cart.length > 0 && (
        <div className="space-y-2.5 border-t border-slate-100 pt-3">
          {!editingIdentity &&
          customerName.trim() &&
          isValidIranianMobile(customerMobile) ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
              <div>
                <div className="font-bold text-emerald-950">{customerName}</div>
                <div dir="ltr" className="tabular-nums text-right text-[11px] text-emerald-800">
                  {normalizeIranianMobile(customerMobile)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingIdentity(true)}
                className="cursor-pointer rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-emerald-900"
              >
                ویرایش
              </button>
            </div>
          ) : (
            <>
              <div className="text-xs font-bold text-slate-800">
                مشخصات جهت صدور فاکتور (فقط نام و موبایل)
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setCheckoutError('');
                  }}
                  placeholder="نام و نام خانوادگی *"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={customerMobile}
                  onChange={(e) => {
                    setCustomerMobile(toEnglishDigits(e.target.value));
                    setCheckoutError('');
                  }}
                  placeholder="09123456789 *"
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-left text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              {matchedCustomerOnCheckout && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomerName(matchedCustomerOnCheckout.name);
                    setCustomerMobile(matchedCustomerOnCheckout.phone);
                    setEditingIdentity(false);
                  }}
                  className="w-full cursor-pointer rounded-lg bg-emerald-50 px-3 py-2 text-right text-[11px] font-semibold text-emerald-900"
                >
                  انتخاب سریع پروفایل قبلی: {matchedCustomerOnCheckout.name}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Tap-First Payment Method Choice */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="text-xs font-semibold text-slate-700">روش پرداخت</div>
        <div className="space-y-2">
          {KIOSK_PAYMENT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPaymentMethod(opt.id)}
              className={`min-h-[48px] w-full cursor-pointer rounded-xl border p-3 text-right transition-colors ${
                paymentMethod === opt.id
                  ? 'border-emerald-700 bg-emerald-50/70'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-semibold text-slate-900">{opt.label}</div>
              <div className="mt-0.5 text-[11px] text-slate-500">{opt.subtitle}</div>
            </button>
          ))}
        </div>

        {paymentMethod === 'card_transfer' && (
          <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-950">
                <CreditCard className="h-4 w-4 text-emerald-700" />
                <span>کارت به کارت خاک دانه</span>
              </span>
              <span className="text-[11px] text-slate-600">{companyBankName}</span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-white px-3 py-2.5">
              <div>
                <div dir="ltr" className="font-mono-code text-sm font-bold text-slate-900">
                  {companyCardNumber}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  به نام: {companyCardOwner}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyCard}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              >
                {copiedCard ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>کپی شماره کارت</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                inputMode="numeric"
                dir="ltr"
                maxLength={4}
                value={cardLast4}
                onChange={(e) => setCardLast4(toEnglishDigits(e.target.value))}
                placeholder="۴ رقم آخر کارت"
                className="tabular-nums min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-left text-xs"
              />
              <input
                type="tel"
                inputMode="numeric"
                dir="ltr"
                value={paymentRef}
                onChange={(e) => {
                  setPaymentRef(toEnglishDigits(e.target.value));
                  setCheckoutError('');
                }}
                placeholder="شماره پیگیری *"
                className="tabular-nums min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-left text-xs"
              />
            </div>
          </div>
        )}

        {paymentMethod === 'online_gateway' && (
          <input
            type="text"
            dir="ltr"
            value={paymentRef}
            onChange={(e) => setPaymentRef(toEnglishDigits(e.target.value))}
            placeholder="کد پیگیری درگاه (اختیاری)"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-left text-xs"
          />
        )}
      </div>

      {/* Promo Code Input */}
      {cart.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">کد تخفیف مناسبتی / فروشگاه</span>
            {appliedPromo && (
              <button
                type="button"
                onClick={() => {
                  setAppliedPromo(null);
                  setPromoCodeInput('');
                }}
                className="cursor-pointer text-[11px] text-red-600 hover:underline"
              >
                حذف کد
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={promoCodeInput}
              onChange={(e) => {
                setPromoCodeInput(e.target.value.toUpperCase());
                setPromoError('');
              }}
              placeholder="مثال: YALDA15"
              className="font-mono-code min-h-[40px] flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-left text-xs uppercase text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleApplyPromoCode()}
              className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              اعمال کد
            </button>
          </div>
          {activePublicPromoCodes.length > 0 && !appliedPromo && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500">کدهای فعال:</span>
              {activePublicPromoCodes.slice(0, 3).map((dc) => (
                <button
                  key={dc.id}
                  type="button"
                  onClick={() => handleApplyPromoCode(dc.code)}
                  className="cursor-pointer rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100"
                >
                  {dc.code} ({formatPersianNumber(dc.discountPercent)}٪)
                </button>
              ))}
            </div>
          )}
          {promoError && <div className="text-[11px] text-red-600">{promoError}</div>}
          {appliedPromo && promoDiscountRials > 0 && (
            <div className="text-[11px] font-semibold text-emerald-800">
              کد {appliedPromo.code} ({formatPersianNumber(appliedPromo.discountPercent)}٪ —{' '}
              {appliedPromo.title}) اعمال شد.
            </div>
          )}
        </div>
      )}

      {checkoutError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
          {checkoutError}
        </div>
      )}

      <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
        {promoDiscountRials > 0 && (
          <>
            <div className="flex items-center justify-between text-slate-600">
              <span>جمع اقلام:</span>
              <span className="tabular-nums">{formatPriceDisplay(cartSubtotalRials, currencyUnit)}</span>
            </div>
            <div className="flex items-center justify-between font-medium text-red-700">
              <span>تخفیف کد ({appliedPromo?.code}):</span>
              <span className="tabular-nums">-{formatPriceDisplay(promoDiscountRials, currencyUnit)}</span>
            </div>
          </>
        )}
        <div className="flex items-center justify-between text-sm font-bold text-slate-900">
          <span>مبلغ نهایی فاکتور:</span>
          <span className="tabular-nums text-emerald-800">
            {formatPriceDisplay(cartPayableRials, currencyUnit)}
          </span>
        </div>
      </div>

      <button
        type="submit"
        disabled={cart.length === 0}
        className="min-h-[48px] w-full cursor-pointer rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.99] hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        تایید و صدور فاکتور الکترونیکی
      </button>
    </form>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F5] pb-20 text-slate-900 lg:pb-8">
      {/* Compact Sticky Top Bar (Single Row, <= 56px on Mobile) */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:h-16">
          <a
            href="#kiosk"
            onClick={(e) => {
              e.preventDefault();
              setViewMode('shop');
            }}
            className="whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-slate-900 sm:text-lg"
          >
            فروشگاه خاک دانه
          </a>

          {/* Desktop 4-Link Navigation */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex">
            <button
              type="button"
              onClick={() => setViewMode('shop')}
              className={`cursor-pointer whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                viewMode === 'shop'
                  ? 'border-b-2 border-emerald-700 font-semibold text-emerald-800'
                  : 'hover:text-slate-900'
              }`}
            >
              فروشگاه محصولات
            </button>
            <button
              type="button"
              onClick={() => setViewMode('services')}
              className={`cursor-pointer whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                viewMode === 'services'
                  ? 'border-b-2 border-emerald-700 font-semibold text-emerald-800'
                  : 'hover:text-slate-900'
              }`}
            >
              نوبت تعویض گلدان و معاینه
            </button>
            <button
              type="button"
              onClick={() => setViewMode('favorites')}
              className={`cursor-pointer whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                viewMode === 'favorites'
                  ? 'border-b-2 border-emerald-700 font-semibold text-emerald-800'
                  : 'hover:text-slate-900'
              }`}
            >
              علاقه‌مندی‌ها ({formatPersianNumber(favoriteIds.size)})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('my_invoices')}
              className={`cursor-pointer whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                viewMode === 'my_invoices'
                  ? 'border-b-2 border-emerald-700 font-semibold text-emerald-800'
                  : 'hover:text-slate-900'
              }`}
            >
              پیگیری فاکتور و نوبت
            </button>
          </nav>

          {/* Top Corner Cart Notification Button + Login Button */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileCartOpen(true);
                } else {
                  setViewMode('shop');
                  document.getElementById('kiosk-cart-aside')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className="relative inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
              aria-label="سبد خرید"
            >
              <span className="relative inline-flex">
                <ShoppingBag className="h-4 w-4 text-emerald-700" />
                {totalCartItems > 0 && (
                  <span
                    className="absolute -top-1.5 -right-1.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"
                    aria-label="کالا در سبد خرید"
                  />
                )}
              </span>
              <span className="hidden sm:inline">سبد خرید</span>
              {totalCartItems > 0 && (
                <span className="tabular-nums font-bold text-emerald-800">
                  ({formatPersianNumber(totalCartItems)})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenStaffLogin}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#111C17] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-900"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>ورود</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1380px] px-3.5 py-4 sm:px-6 sm:py-6">
        {viewMode === 'services' ? (
          /* Tap-First Customer Service Booking with Minimal Typing */
          <div className="mx-auto max-w-4xl space-y-5">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  رزرو سریع نوبت تعویض گلدان و معاینه گیاه
                </h1>
                <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                  با لمس گزینه‌های آماده نوبت خود را در چند ثانیه ثبت کنید؛ بدون نیاز به تایپ طولانی
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('shop')}
                className="hidden cursor-pointer self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:inline-flex"
              >
                بازگشت به فروشگاه
              </button>
            </div>

            <form
              onSubmit={handleBookAppointment}
              className="space-y-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
            >
              {/* 1. Tap Service Type */}
              <div className="space-y-2.5">
                <label className="block text-sm font-bold text-slate-900">
                  ۱. انتخاب خدمت (با یک لمس)
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {SERVICE_CATALOG.map((srv) => {
                    const active = serviceType === srv.id;
                    const Icon = srv.id === 'repotting' ? Sprout : Stethoscope;
                    const fee =
                      visitLocation === 'in_store' ? srv.feeInStoreRials : srv.feeOnSiteRials;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => {
                          setServiceType(srv.id);
                          setSelectedNoteChips([]);
                        }}
                        className={`flex min-h-[92px] cursor-pointer flex-col justify-between rounded-2xl border p-4 text-right transition-colors ${
                          active
                            ? 'border-emerald-700 bg-emerald-50/75 ring-1 ring-emerald-700'
                            : 'border-slate-200 bg-white hover:border-slate-400'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2">
                              <Icon
                                className={`h-5 w-5 ${
                                  active ? 'text-emerald-700' : 'text-slate-500'
                                }`}
                              />
                              <span className="text-sm font-bold text-slate-900 sm:text-base">
                                {srv.title}
                              </span>
                            </span>
                            <span className="tabular-nums text-xs font-bold text-emerald-800">
                              {formatPriceDisplay(fee, currencyUnit)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-5 text-slate-600">{srv.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Visit Location */}
              <div className="space-y-2.5 border-t border-slate-100 pt-5">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <MapPin className="h-4 w-4 text-emerald-700" />
                  <span>۲. محل انجام خدمت</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVisitLocation('in_store')}
                    className={`min-h-[48px] cursor-pointer rounded-xl border px-3 py-2.5 text-center text-xs font-semibold ${
                      visitLocation === 'in_store'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    حضوری در فروشگاه خاک دانه
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisitLocation('on_site')}
                    className={`min-h-[48px] cursor-pointer rounded-xl border px-3 py-2.5 text-center text-xs font-semibold ${
                      visitLocation === 'on_site'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    اعزام کارشناس به محل شما
                  </button>
                </div>
              </div>

              {/* 3. Horizontal Tap-Friendly Jalali Date Cards + Time Slot Grid */}
              <div className="space-y-4 border-t border-slate-100 pt-5">
                <div>
                  <label className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Calendar className="h-4 w-4 text-emerald-700" />
                    <span>۳. انتخاب روز مراجعه</span>
                  </label>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {upcomingDays.map((d) => {
                      const active = preferredDate === d.value;
                      return (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => setPreferredDate(d.value)}
                          className={`min-h-[60px] min-w-[104px] shrink-0 cursor-pointer rounded-xl border px-3 py-2 text-center transition-colors ${
                            active
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-bold">{d.weekday}</div>
                          <div
                            className={`mt-0.5 text-[11px] ${
                              active ? 'text-emerald-100' : 'text-slate-500'
                            }`}
                          >
                            {d.dayMonth}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Clock className="h-4 w-4 text-emerald-700" />
                    <span>۴. بازه زمانی</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`tabular-nums min-h-[46px] cursor-pointer rounded-xl border px-2 py-2.5 text-center text-xs font-semibold ${
                          timeSlot === slot
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4. Zero-Typing Plant Type, Pot Size & Multi-Select Chips */}
              <div className="space-y-4 border-t border-slate-100 pt-5">
                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-800">
                    ۵. نوع گیاه شما (انتخاب با لمس)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {PLANT_TYPE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setSelectedPlantPreset(preset);
                          if (preset !== 'سایر گیاهان') setCustomPlantName('');
                        }}
                        className={`min-h-[42px] cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                          selectedPlantPreset === preset
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  {selectedPlantPreset === 'سایر گیاهان' && (
                    <input
                      type="text"
                      value={customPlantName}
                      onChange={(e) => setCustomPlantName(e.target.value)}
                      placeholder="نام گیاه را وارد کنید (اختیاری)"
                      className="mt-2.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-700 focus:outline-none"
                    />
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-800">
                    ۶. تعداد یا سایز گلدان
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {POT_SIZE_PRESETS.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setPotSizeOrCount(sz)}
                        className={`min-h-[42px] cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                          potSizeOrCount === sz
                            ? 'border-emerald-700 bg-emerald-50 font-bold text-emerald-900 ring-1 ring-emerald-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      ۷. {serviceType === 'repotting' ? 'بستر خاک و نیازهای تعویض' : 'علائم مشاهده‌شده'} (انتخاب چندگانه)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowExtraNoteInput((v) => !v)}
                      className="cursor-pointer text-[11px] font-medium text-emerald-700 hover:underline"
                    >
                      {showExtraNoteInput ? 'بستن یادداشت متنی' : '+ افزودن توضیح دلخواه'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(serviceType === 'repotting'
                      ? REPOTTING_NOTE_CHIPS
                      : CHECKUP_SYMPTOM_CHIPS
                    ).map((chip) => {
                      const active = selectedNoteChips.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleNoteChip(chip)}
                          className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                          <span>{chip}</span>
                        </button>
                      );
                    })}
                  </div>
                  {showExtraNoteInput && (
                    <input
                      type="text"
                      value={extraServiceNote}
                      onChange={(e) => setExtraServiceNote(e.target.value)}
                      placeholder="توضیح تکمیلی اختیاری..."
                      className="mt-2.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-700 focus:outline-none"
                    />
                  )}
                </div>
              </div>

              {/* 5. Minimal Required Contact Input */}
              <div className="border-t border-slate-100 pt-5">
                {!editingIdentity &&
                customerName.trim() &&
                isValidIranianMobile(customerMobile) ? (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs">
                    <div>
                      <div className="text-[11px] text-emerald-700">ثبت‌نام سریع با مشخصات تاییدشده شما:</div>
                      <div className="mt-0.5 font-bold text-slate-900">
                        {customerName} ·{' '}
                        <span dir="ltr" className="tabular-nums">
                          {normalizeIranianMobile(customerMobile)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingIdentity(true)}
                      className="min-h-[38px] cursor-pointer rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900"
                    >
                      تغییر شماره
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        نام و نام خانوادگی شما *
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          setServiceError('');
                        }}
                        placeholder="مثلاً: مریم حسینی"
                        className="min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        شماره موبایل *
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        value={customerMobile}
                        onChange={(e) => {
                          setCustomerMobile(toEnglishDigits(e.target.value));
                          setServiceError('');
                        }}
                        placeholder="09123456789"
                        className="tabular-nums min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2 text-left text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {serviceError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  {serviceError}
                </div>
              )}

              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div className="text-xs text-slate-600">
                  <span>هزینه برآوردی پایه خدمت: </span>
                  <strong className="tabular-nums text-sm text-emerald-800">
                    {formatPriceDisplay(estimatedServiceFeeRials, currencyUnit)}
                  </strong>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    تسویه نهایی پس از بررسی گیاه در فروشگاه یا کارت‌به‌کارت
                  </div>
                </div>
                <button
                  type="submit"
                  className="min-h-[48px] w-full cursor-pointer whitespace-nowrap rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.99] hover:bg-emerald-800 sm:w-auto"
                >
                  ثبت فوری وقت و دریافت کد نوبت
                </button>
              </div>
            </form>
          </div>
        ) : viewMode !== 'my_invoices' ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Catalog Column */}
            <div className="space-y-4 lg:col-span-8">
              {/* Mobile-First Quick Search + Tap Filters */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">
                      {viewMode === 'favorites'
                        ? 'محصولات نشان‌شده شما'
                        : 'کاتالوگ فروشگاه خاک دانه'}
                    </h1>
                    <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                      {formatPersianNumber(filteredProducts.length)} کالا · انتخاب لمسی و صدور فوری فاکتور
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => onChangeCurrencyUnit('toman')}
                        className={`min-h-[34px] cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                          currencyUnit === 'toman'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        تومان
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeCurrencyUnit('rial')}
                        className={`min-h-[34px] cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                          currencyUnit === 'rial'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        ریال
                      </button>
                    </div>

                    <div className="hidden items-center gap-1 rounded-lg border border-slate-200 p-1 sm:flex">
                      <button
                        type="button"
                        onClick={() => setLayoutMode('grid')}
                        className={`cursor-pointer rounded p-1.5 ${
                          layoutMode === 'grid'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                        title="نمای شبکه‌ای"
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLayoutMode('list')}
                        className={`cursor-pointer rounded p-1.5 ${
                          layoutMode === 'list'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                        title="نمای لیستی"
                      >
                        <List className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Search + Filter Drawer Toggle */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="جستجوی کود، خاک، سم، بذر..."
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 py-2 pr-9 pl-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((v) => !v)}
                    className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium ${
                      showAdvancedFilters || pricePresetId !== 'all'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <span>محدوده قیمت</span>
                  </button>
                </div>

                {/* Expandable Tap-Friendly Price Presets (Zero Typing Default) */}
                {showAdvancedFilters && (
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {PRICE_RANGE_PRESETS.map((pr) => (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => {
                            setPricePresetId(pr.id);
                            setMinPriceInput('');
                            setMaxPriceInput('');
                            setPage(1);
                          }}
                          className={`min-h-[38px] cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium ${
                            pricePresetId === pr.id
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          {pr.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="tel"
                        inputMode="numeric"
                        dir="ltr"
                        value={minPriceInput}
                        onChange={(e) => {
                          setMinPriceInput(toEnglishDigits(e.target.value));
                          setPricePresetId('custom');
                          setPage(1);
                        }}
                        placeholder={`حداقل دلخواه (${currencyUnit === 'toman' ? 'تومان' : 'ریال'})`}
                        className="tabular-nums min-h-[40px] w-1/2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs"
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        dir="ltr"
                        value={maxPriceInput}
                        onChange={(e) => {
                          setMaxPriceInput(toEnglishDigits(e.target.value));
                          setPricePresetId('custom');
                          setPage(1);
                        }}
                        placeholder="حداکثر دلخواه"
                        className="tabular-nums min-h-[40px] w-1/2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs"
                      />
                    </div>
                  </div>
                )}

                {/* One-Tap Quick Merchandising Strip: All / Best Sellers / Special Offers */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('shop');
                      setShowcaseFilter('all');
                      setPage(1);
                    }}
                    className={`min-h-[38px] cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      showcaseFilter === 'all' && viewMode === 'shop'
                        ? 'bg-[#111C17] text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    همه کالاها
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('shop');
                      setShowcaseFilter(showcaseFilter === 'bestsellers' ? 'all' : 'bestsellers');
                      setPage(1);
                    }}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      showcaseFilter === 'bestsellers' && viewMode === 'shop'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" />
                    <span>محصولات پرفروش ({formatPersianNumber(bestSellersCount)})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('shop');
                      setShowcaseFilter(
                        showcaseFilter === 'special_offers' ? 'all' : 'special_offers',
                      );
                      setPage(1);
                    }}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      showcaseFilter === 'special_offers' && viewMode === 'shop'
                        ? 'border-red-600 bg-red-600 text-white'
                        : 'border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/70'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>فروش ویژه و تخفیف‌دار ({formatPersianNumber(specialOffersCount)})</span>
                  </button>
                </div>

                {/* Horizontal Swipeable Color Categories */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setViewMode('shop');
                      setPage(1);
                    }}
                    className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      selectedCategory === 'all' && viewMode === 'shop'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    همه دسته‌ها ({formatPersianNumber(products.filter((p) => p.priceRials > 0).length)})
                  </button>
                  {categories.map((cat) => {
                    const active = selectedCategory === cat.id && viewMode === 'shop';
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setViewMode('shop');
                          setSelectedCategory(active ? 'all' : cat.id);
                          setPage(1);
                        }}
                        className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-xs border border-black/10"
                          style={{ backgroundColor: cat.hex }}
                        />
                        <span>{cat.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* One-Tap Quick Sort & Filter Strip (Zero Typing) */}
                <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-2.5">
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </span>
                  {(
                    [
                      { id: 'featured', label: 'پیشنهادی' },
                      { id: 'newest', label: 'جدیدترین' },
                      { id: 'price_asc', label: 'ارزان‌ترین' },
                      { id: 'price_desc', label: 'گران‌ترین' },
                      { id: 'stock_desc', label: 'موجودترین' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSortBy(opt.id);
                        setPage(1);
                      }}
                      className={`min-h-[36px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        sortBy === opt.id
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => {
                      setOnlyAvailable((v) => !v);
                      setPage(1);
                    }}
                    className={`min-h-[36px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      onlyAvailable
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    فقط موجود
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOnlyWithPhoto((v) => !v);
                      setPage(1);
                    }}
                    className={`min-h-[36px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      onlyWithPhoto
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    تصویر‌دار ({formatPersianNumber(photosCount)})
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode(viewMode === 'favorites' ? 'shop' : 'favorites')}
                    className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium lg:hidden ${
                      viewMode === 'favorites'
                        ? 'border-red-600 bg-red-50 text-red-700'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5" />
                    <span>نشان‌شده ({formatPersianNumber(favoriteIds.size)})</span>
                  </button>
                </div>
              </div>

              {/* Product Showcase Grid (2-col on mobile for fast thumb scanning!) */}
              {pageProducts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  {viewMode === 'favorites'
                    ? 'هنوز محصولی به لیست علاقه‌مندی‌ها اضافه نکرده‌اید.'
                    : 'محصولی مطابق فیلترهای انتخاب‌شده یافت نشد.'}
                </div>
              ) : layoutMode === 'grid' ? (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
                  {pageProducts.map((product) => {
                    const cat = categoryMap.get(product.categoryId);
                    const inCart = cart.find((c) => c.productId === product.id);
                    const isFav = favoriteIds.has(product.id);
                    const discPct = getDiscountPercent(product);
                    const effectivePrice = getEffectivePriceRials(product);
                    const isBest = bestSellerIds.has(product.id);
                    const isSpecial = isProductSpecialOffer(product);
                    return (
                      <div
                        key={product.id}
                        className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
                      >
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(product.id, e)}
                            className={`absolute top-2 left-2 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 transition-colors hover:bg-white ${
                              isFav ? 'text-red-600' : 'text-slate-400 hover:text-red-500'
                            }`}
                            title="افزودن به علاقه‌مندی‌ها"
                          >
                            <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>

                          {discPct > 0 && (
                            <span className="tabular-nums absolute top-2 right-2 z-10 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                              {formatPersianNumber(discPct)}٪ تخفیف
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => setDetailProduct(product)}
                            className="block w-full cursor-pointer text-right"
                          >
                            <ProductThumb
                              src={product.photoUrl}
                              alt={product.name}
                              code={product.code}
                              className="h-36 w-full border-x-0 border-t-0 sm:h-44"
                              iconClassName="h-8 w-8"
                            />

                            <div className="p-3 pb-2 sm:p-4 sm:pb-2">
                              <div className="flex items-center justify-between gap-1.5 text-[10px] text-slate-500 sm:text-[11px]">
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span
                                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                                    style={{ backgroundColor: cat?.hex || '#64748B' }}
                                  />
                                  <span className="truncate">{cat?.name}</span>
                                </span>
                                {(isSpecial || isBest) && (
                                  <span
                                    className={`shrink-0 font-semibold ${
                                      isSpecial ? 'text-red-600' : 'text-amber-700'
                                    }`}
                                  >
                                    {isSpecial ? product.discountLabel || 'فروش ویژه' : 'پرفروش'}
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-1 line-clamp-2 text-xs font-bold text-slate-900 hover:text-emerald-800 sm:text-sm">
                                {product.name}
                              </h3>
                              <div className="mt-1 text-[10px] text-slate-500 sm:text-[11px]">
                                {product.stock > 0
                                  ? `موجود (${formatPersianNumber(product.stock)})`
                                  : 'استعلام از صندوق'}
                              </div>
                            </div>
                          </button>
                        </div>

                        <div className="flex flex-col gap-2 border-t border-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3">
                          <div>
                            {discPct > 0 && (
                              <div className="tabular-nums text-[10px] text-slate-400 line-through sm:text-[11px]">
                                {formatPriceDisplay(product.priceRials, currencyUnit)}
                              </div>
                            )}
                            <div className="tabular-nums text-xs font-bold text-emerald-800 sm:text-sm">
                              {formatPriceDisplay(effectivePrice, currencyUnit)}
                            </div>
                          </div>

                          {inCart ? (
                            <div className="flex items-center justify-between gap-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-0.5 sm:justify-end">
                              <button
                                type="button"
                                onClick={() => setCartQty(product.id, inCart.quantity - 1)}
                                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white text-slate-700 hover:bg-slate-100"
                                aria-label="کم کردن"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="tabular-nums w-6 text-center text-xs font-bold text-emerald-950">
                                {formatPersianNumber(inCart.quantity)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setCartQty(product.id, inCart.quantity + 1)}
                                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white text-slate-700 hover:bg-slate-100"
                                aria-label="زیاد کردن"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addToCart(product)}
                              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition-transform active:scale-[0.98] hover:bg-emerald-800 sm:w-auto"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>افزودن</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {pageProducts.map((product) => {
                    const cat = categoryMap.get(product.categoryId);
                    const inCart = cart.find((c) => c.productId === product.id);
                    const discPct = getDiscountPercent(product);
                    const effectivePrice = getEffectivePriceRials(product);
                    return (
                      <div
                        key={product.id}
                        className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-slate-50/70"
                      >
                        <button
                          type="button"
                          onClick={() => setDetailProduct(product)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-right"
                        >
                          <ProductThumb
                            src={product.photoUrl}
                            alt={product.name}
                            className="h-16 w-16 rounded-lg"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                              <span
                                className="h-2.5 w-2.5 rounded-xs"
                                style={{ backgroundColor: cat?.hex || '#64748B' }}
                              />
                              <span>{cat?.name}</span>
                              <span aria-hidden="true">·</span>
                              <span dir="ltr" className="font-mono-code">
                                {product.code}
                              </span>
                              {discPct > 0 && (
                                <span className="font-bold text-red-600">
                                  · {formatPersianNumber(discPct)}٪ تخفیف
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 truncate text-sm font-bold text-slate-900">
                              {product.name}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {product.stock > 0
                                ? `موجود (${formatPersianNumber(product.stock)} ${product.unitLabel})`
                                : 'استعلام از صندوق'}
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-4">
                          <div className="text-left">
                            {discPct > 0 && (
                              <div className="tabular-nums text-[11px] text-slate-400 line-through">
                                {formatPriceDisplay(product.priceRials, currencyUnit)}
                              </div>
                            )}
                            <div className="tabular-nums text-sm font-bold text-emerald-800">
                              {formatPriceDisplay(effectivePrice, currencyUnit)}
                            </div>
                          </div>
                          {inCart ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setCartQty(product.id, inCart.quantity - 1)}
                                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-300"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="tabular-nums w-6 text-center text-xs font-bold">
                                {formatPersianNumber(inCart.quantity)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setCartQty(product.id, inCart.quantity + 1)}
                                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-300"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addToCart(product)}
                              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>افزودن</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Store Pagination */}
              {filteredProducts.length > pageSize && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                  <div className="tabular-nums">
                    {formatPersianNumber((safePage - 1) * pageSize + 1)} تا{' '}
                    {formatPersianNumber(Math.min(safePage * pageSize, filteredProducts.length))} از{' '}
                    {formatPersianNumber(filteredProducts.length)} کالا
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="min-h-[38px] cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      صفحه قبل
                    </button>
                    <span className="tabular-nums font-medium">
                      {formatPersianNumber(safePage)} / {formatPersianNumber(totalPages)}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="min-h-[38px] cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      صفحه بعد
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Desktop Sticky Cart Sidebar (Hidden on < lg where Bottom Bar + Slide-up Sheet takes over) */}
            <aside id="kiosk-cart-aside" className="hidden lg:sticky lg:top-20 lg:col-span-4 lg:block">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                {renderCartFormContent()}
              </div>
            </aside>
          </div>
        ) : (
          /* Customer Invoice & Appointment Lookup */
          <div className="space-y-5">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    پیگیری فاکتورها و نوبت‌های من
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    با وارد کردن شماره موبایل، تمام فاکتورهای الکترونیکی و نوبت‌های خود را ببینید
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={lookupMobileInput}
                    onChange={(e) => setLookupMobileInput(toEnglishDigits(e.target.value))}
                    placeholder="09123456789"
                    className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-left text-xs sm:w-52"
                  />
                </div>
              </div>

              {!isValidIranianMobile(lookupNormalized) ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  شماره موبایل ۱۱ رقمی خود را وارد کنید تا فاکتورها و نوبت‌های ثبت‌شده نمایش داده شوند.
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <h3 className="mb-3 text-sm font-bold text-slate-900">
                      فاکتورهای الکترونیکی ({formatPersianNumber(myInvoices.length)})
                    </h3>
                    {myInvoices.length === 0 ? (
                      <div className="rounded-xl border border-slate-100 bg-slate-50 py-6 text-center text-xs text-slate-500">
                        تاکنون فاکتوری با شماره <span dir="ltr">{lookupNormalized}</span> ثبت نشده است.
                      </div>
                    ) : (
                      <>
                        {/* Mobile Card List */}
                        <div className="space-y-2.5 md:hidden">
                          {myInvoices.map((inv) => (
                            <div
                              key={inv.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
                            >
                              <div>
                                <div dir="ltr" className="font-mono-code text-right font-bold text-slate-900">
                                  {inv.invoiceNumber}
                                </div>
                                <div className="tabular-nums mt-0.5 text-[11px] text-slate-500">
                                  {formatJalaliDateTime(inv.createdAt)} · {formatPersianNumber(inv.items.length)} ردیف
                                </div>
                                <div className="tabular-nums mt-1 font-bold text-emerald-800">
                                  {formatPriceDisplay(inv.totalRials, currencyUnit)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setIssuedInvoice(inv)}
                                className="min-h-[40px] cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
                              >
                                مشاهده
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Desktop Table */}
                        <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                          <table className="w-full min-w-[640px] border-collapse text-right text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                              <tr>
                                <th className="px-4 py-3">شماره فاکتور</th>
                                <th className="px-4 py-3">زمان صدور</th>
                                <th className="px-4 py-3">اقلام</th>
                                <th className="px-4 py-3">مبلغ کل</th>
                                <th className="px-4 py-3">وضعیت</th>
                                <th className="px-4 py-3 text-center">مشاهده</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {myInvoices.map((inv) => (
                                <tr key={inv.id} className="hover:bg-slate-50">
                                  <td dir="ltr" className="font-mono-code px-4 py-3 text-right font-semibold">
                                    {inv.invoiceNumber}
                                  </td>
                                  <td className="tabular-nums px-4 py-3 text-slate-600">
                                    {formatJalaliDateTime(inv.createdAt)}
                                  </td>
                                  <td className="tabular-nums px-4 py-3">
                                    {formatPersianNumber(inv.items.length)} ردیف
                                  </td>
                                  <td className="tabular-nums px-4 py-3 font-bold text-emerald-800">
                                    {formatPriceDisplay(inv.totalRials, currencyUnit)}
                                  </td>
                                  <td className="px-4 py-3">
                                    {inv.status === 'paid'
                                      ? 'پرداخت‌شده'
                                      : inv.status === 'awaiting_counter'
                                        ? 'آماده پرداخت در صندوق'
                                        : 'در انتظار تسویه'}
                                  </td>
                                  <td className="px-4 py-3 text-center">
                                    <button
                                      type="button"
                                      onClick={() => setIssuedInvoice(inv)}
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100"
                                    >
                                      <FileText className="h-3.5 w-3.5" />
                                      <span>مشاهده فاکتور</span>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>

                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        نوبت‌های تعویض گلدان و معاینه گیاه ({formatPersianNumber(myAppointments.length)})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setViewMode('services')}
                        className="cursor-pointer text-xs font-medium text-emerald-700 hover:underline"
                      >
                        + رزرو نوبت جدید
                      </button>
                    </div>
                    {myAppointments.length === 0 ? (
                      <div className="rounded-xl border border-slate-100 bg-slate-50 py-6 text-center text-xs text-slate-500">
                        هنوز نوبتی برای تعویض گلدان یا معاینه گیاه با این شماره ثبت نشده است.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {myAppointments.map((app) => (
                          <div
                            key={app.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
                          >
                            <div>
                              <div className="font-bold text-slate-900">
                                {app.serviceType === 'repotting' ? 'تعویض گلدان' : 'معاینه گیاه'} — {app.plantName}
                              </div>
                              <div className="tabular-nums mt-0.5 text-[11px] text-slate-500">
                                {app.preferredDateJalali} · {app.timeSlot} · کد {app.appointmentCode}
                              </div>
                              <div className="mt-1 font-medium text-emerald-800">
                                {APPOINTMENT_STATUS_LABELS[app.status]}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setBookedAppointment(app)}
                              className="min-h-[40px] cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
                            >
                              برگه نوبت
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Navigation Bar (56px height, < 15% cap with 56px header) */}
      <nav
        aria-label="منوی اصلی موبایل"
        className="no-print fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => {
              setMobileCartOpen(false);
              setViewMode('shop');
            }}
            className={`flex h-full cursor-pointer flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              viewMode === 'shop' && !mobileCartOpen ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span>فروشگاه</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileCartOpen(false);
              setViewMode('services');
            }}
            className={`flex h-full cursor-pointer flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              viewMode === 'services' && !mobileCartOpen ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <Sprout className="h-5 w-5" />
            <span>نوبت گیاه</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className={`relative flex h-full cursor-pointer flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              mobileCartOpen || totalCartItems > 0 ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <span className="relative inline-flex">
              <ShoppingBag className="h-5 w-5" />
              {totalCartItems > 0 && (
                <span
                  className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"
                  aria-label="دارای کالا در سبد خرید"
                />
              )}
            </span>
            <span>
              سبد خرید{totalCartItems > 0 ? ` (${formatPersianNumber(totalCartItems)})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileCartOpen(false);
              setViewMode('my_invoices');
            }}
            className={`flex h-full cursor-pointer flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              viewMode === 'my_invoices' && !mobileCartOpen ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <FileText className="h-5 w-5" />
            <span>پیگیری</span>
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Up Cart & Checkout Drawer */}
      {mobileCartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-2xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300" />
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600"
                aria-label="بستن سبد خرید"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderCartFormContent()}
          </div>
        </div>
      )}

      {/* Customer Product Detail Modal */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span
                    className="h-3 w-3 rounded-xs"
                    style={{
                      backgroundColor: categoryMap.get(detailProduct.categoryId)?.hex || '#64748B',
                    }}
                  />
                  <span>{categoryMap.get(detailProduct.categoryId)?.name}</span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr" className="font-mono-code">
                    {detailProduct.code}
                  </span>
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
                  {detailProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <ProductThumb
                  src={detailProduct.photoUrl}
                  alt={detailProduct.name}
                  code={detailProduct.code}
                  className="h-52 w-full rounded-xl"
                  iconClassName="h-8 w-8"
                />
              </div>

              <div className="flex flex-col justify-between sm:col-span-7">
                <div>
                  {getDiscountPercent(detailProduct) > 0 && (
                    <div className="mb-1 flex items-center gap-2 text-xs">
                      <span className="tabular-nums text-slate-400 line-through">
                        {formatPriceDisplay(detailProduct.priceRials, currencyUnit)}
                      </span>
                      <span className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                        {formatPersianNumber(getDiscountPercent(detailProduct))}٪ تخفیف
                      </span>
                    </div>
                  )}
                  <div className="tabular-nums text-2xl font-bold text-emerald-800">
                    {formatPriceDisplay(getEffectivePriceRials(detailProduct), currencyUnit)}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                    <div>
                      <span className="text-slate-500">واحد: </span>
                      <strong className="text-slate-900">{detailProduct.unitLabel}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">موجودی: </span>
                      <strong className="text-slate-900">
                        {detailProduct.stock > 0
                          ? `${formatPersianNumber(detailProduct.stock)} عدد`
                          : 'استعلام از صندوق'}
                      </strong>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-700">
                    {detailProduct.description}
                  </p>
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(detailProduct);
                      setDetailProduct(null);
                    }}
                    className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 sm:w-auto"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>افزودن به سبد خرید</span>
                  </button>
                </div>
              </div>
            </div>

            {relatedForDetail.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-4">
                <div className="mb-2.5 text-xs font-bold text-slate-700">
                  محصولات مرتبط در همین دسته‌بندی
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {relatedForDetail.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => setDetailProduct(rel)}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-2 text-right hover:border-emerald-600"
                    >
                      <ProductThumb
                        src={rel.photoUrl}
                        alt={rel.name}
                        className="h-10 w-10 rounded-md"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900">
                          {rel.name}
                        </div>
                        <div className="tabular-nums mt-0.5 text-xs font-bold text-emerald-800">
                          {formatPriceDisplay(rel.priceRials, currencyUnit)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Electronic Invoice Modal */}
      {issuedInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-6 w-6 text-emerald-700" />
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    فاکتور الکترونیکی رسمی شرکت خاک دانه
                  </h3>
                  <div className="text-xs text-slate-500">
                    شماره سند:{' '}
                    <span dir="ltr" className="font-mono-code font-semibold text-slate-800">
                      {issuedInvoice.invoiceNumber}
                    </span>{' '}
                    · {formatJalaliDateTime(issuedInvoice.createdAt)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIssuedInvoice(null)}
                className="no-print cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div>
                <span className="text-slate-500">خریدار: </span>
                <strong>{issuedInvoice.customerName}</strong>
              </div>
              <div>
                <span className="text-slate-500">موبایل: </span>
                <strong dir="ltr" className="tabular-nums">
                  {issuedInvoice.customerPhone}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">روش پرداخت: </span>
                <strong>{PAYMENT_LABELS[issuedInvoice.paymentMethod]}</strong>
              </div>
              <div>
                <span className="text-slate-500">وضعیت: </span>
                <strong className="text-emerald-800">
                  {issuedInvoice.status === 'paid'
                    ? 'تسویه شده'
                    : 'آماده تسویه در صندوق فروشگاه'}
                </strong>
              </div>
              {issuedInvoice.paymentRef && (
                <div>
                  <span className="text-slate-500">شماره پیگیری: </span>
                  <strong dir="ltr" className="font-mono-code">
                    {issuedInvoice.paymentRef}
                  </strong>
                </div>
              )}
              {issuedInvoice.cardLast4 && (
                <div>
                  <span className="text-slate-500">۴ رقم کارت مبدا: </span>
                  <strong dir="ltr" className="font-mono-code">
                    {issuedInvoice.cardLast4}
                  </strong>
                </div>
              )}
            </div>

            <table className="mb-4 w-full border-collapse border border-slate-200 text-right text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="border border-slate-200 px-3 py-2">کد</th>
                  <th className="border border-slate-200 px-3 py-2">شرح کالا</th>
                  <th className="border border-slate-200 px-3 py-2 text-center">تعداد</th>
                  <th className="border border-slate-200 px-3 py-2">فی</th>
                  <th className="border border-slate-200 px-3 py-2">مبلغ</th>
                </tr>
              </thead>
              <tbody>
                {issuedInvoice.items.map((it) => (
                  <tr key={it.productId}>
                    <td dir="ltr" className="font-mono-code border border-slate-200 px-3 py-2 text-right">
                      {it.productCode}
                    </td>
                    <td className="border border-slate-200 px-3 py-2 font-medium">
                      {it.productName}
                    </td>
                    <td className="tabular-nums border border-slate-200 px-3 py-2 text-center">
                      {formatPersianNumber(it.quantity)}
                    </td>
                    <td className="tabular-nums border border-slate-200 px-3 py-2">
                      {formatPriceDisplay(it.unitPriceRials, currencyUnit)}
                    </td>
                    <td className="tabular-nums border border-slate-200 px-3 py-2 font-semibold">
                      {formatPriceDisplay(it.lineTotalRials, currencyUnit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              {issuedInvoice.discountRials > 0 && (
                <>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>جمع اقلام:</span>
                    <span className="tabular-nums">
                      {formatPriceDisplay(issuedInvoice.subtotalRials, currencyUnit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-medium text-red-700">
                    <span>
                      تخفیف{issuedInvoice.promoCodeUsed ? ` (کد ${issuedInvoice.promoCodeUsed})` : ''}:
                    </span>
                    <span className="tabular-nums">
                      -{formatPriceDisplay(issuedInvoice.discountRials, currencyUnit)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between text-sm font-bold">
                <span>مبلغ قابل پرداخت:</span>
                <span className="tabular-nums text-emerald-800">
                  {formatPriceDisplay(issuedInvoice.totalRials, currencyUnit)}
                </span>
              </div>
            </div>

            <div className="no-print mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>چاپ فاکتور</span>
              </button>
              <button
                type="button"
                onClick={() => setIssuedInvoice(null)}
                className="min-h-[42px] cursor-pointer rounded-xl bg-emerald-700 px-5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                تایید و بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Appointment Confirmation Modal */}
      {bookedAppointment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-6 w-6 text-emerald-700" />
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    برگه ثبت نوبت خدمات گیاهی خاک دانه
                  </h3>
                  <div className="text-xs text-slate-500">
                    کد نوبت:{' '}
                    <span dir="ltr" className="font-mono-code font-bold text-slate-900">
                      {bookedAppointment.appointmentCode}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBookedAppointment(null)}
                className="no-print cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">نوع خدمت:</span>
                <strong className="text-slate-900">
                  {bookedAppointment.serviceType === 'repotting'
                    ? 'تعویض گلدان'
                    : 'معاینه تخصصی گیاه'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">نام مشتری:</span>
                <strong className="text-slate-900">{bookedAppointment.customerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">شماره تماس:</span>
                <strong dir="ltr" className="tabular-nums text-slate-900">
                  {bookedAppointment.customerPhone}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">تاریخ و بازه مراجعه:</span>
                <strong className="tabular-nums text-emerald-800">
                  {bookedAppointment.preferredDateJalali} · {bookedAppointment.timeSlot}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">محل انجام خدمت:</span>
                <strong className="text-slate-900">
                  {bookedAppointment.visitLocation === 'in_store'
                    ? 'حضوری در فروشگاه خاک دانه'
                    : 'اعزام کارشناس به محل مشتری'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">گیاه و حجم کار:</span>
                <strong className="text-slate-900">
                  {bookedAppointment.plantName} ({bookedAppointment.potSizeOrCount})
                </strong>
              </div>
              {bookedAppointment.symptomsOrNotes && (
                <div className="border-t border-slate-200 pt-2 text-slate-700">
                  <span className="text-slate-500">موارد انتخاب‌شده: </span>
                  {bookedAppointment.symptomsOrNotes}
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold">
                <span>تعرفه پایه برآوردی:</span>
                <span className="tabular-nums text-emerald-800">
                  {formatPriceDisplay(bookedAppointment.estimatedFeeRials, currencyUnit)}
                </span>
              </div>
            </div>

            <div className="no-print mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>چاپ برگه نوبت</span>
              </button>
              <button
                type="button"
                onClick={() => setBookedAppointment(null)}
                className="min-h-[42px] cursor-pointer rounded-xl bg-emerald-700 px-5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                تایید و بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
