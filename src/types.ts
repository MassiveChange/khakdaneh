export type CategoryColorKey =
  | 'orange'
  | 'yellow'
  | 'pink'
  | 'green'
  | 'blue'
  | 'purple'
  | 'slate';

export interface ProductCategory {
  id: string;
  name: string;
  colorKey: CategoryColorKey;
  hex: string;
  bgTint: string;
  borderTint: string;
  textTint: string;
  description: string;
  isSystemDefault?: boolean;
}

export type ProductSource = 'pdf_24_azar' | 'basalam' | 'merged' | 'manual';

export interface Product {
  id: string;
  rowNumber?: number;
  code: string;
  name: string;
  categoryId: string;
  stock: number;
  /** Consumer price in Rials (exact 24 Azar baseline or edited price) */
  priceRials: number;
  /** Original 24 Azar baseline price in Rials */
  base24AzarPriceRials: number;
  /** USD equivalent locked at 24 Azar or current baseline */
  usdEquivalent: number;
  /** Tether (USDT) equivalent */
  usdtEquivalent: number;
  /** Whether price automatically tracks proposed currency updates when approved */
  currencyIndexed: boolean;
  description: string;
  unitLabel: string;
  source: ProductSource;
  basalamId?: number;
  basalamUrl?: string;
  basalamPriceRials?: number;
  basalamStock?: number;
  basalamCategory?: string;
  basalamDescription?: string;
  photoUrl?: string;
  /** Discount percentage (0-90) applied on top of consumer price */
  discountPercent?: number;
  discountLabel?: string;
  isSpecialOffer?: boolean;
  isBestSellerOverride?: boolean;
  lastSyncedAt?: string;
  updatedAt: string;
}

export interface ExchangeRateSnapshot {
  id: string;
  dateJalali: string;
  dateIso: string;
  usdRials: number;
  usdOpenRials?: number;
  usdLowRials?: number;
  usdHighRials?: number;
  usdtRials: number;
  source: string;
  note?: string;
}

export interface PriceChangeRecord {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  oldPriceRials: number;
  newPriceRials: number;
  changePercent: number;
  reason:
    | 'manual_single'
    | 'bulk_edit'
    | 'percentage_adjust'
    | 'usd_rate_approved'
    | 'usdt_rate_approved'
    | 'basalam_sync'
    | 'initial_import';
  reasonLabel: string;
  appliedRateRials?: number;
  createdAt: string;
  createdAtJalali: string;
}

export interface InflationProposalItem {
  productId: string;
  productName: string;
  productCode: string;
  categoryId: string;
  currentPriceRials: number;
  proposedPriceRials: number;
  diffRials: number;
  diffPercent: number;
  usdEquivalent: number;
  selected: boolean;
}

export interface BasalamSyncProduct {
  basalamId: number;
  name: string;
  priceRials: number;
  primaryPriceRials: number;
  stock: number;
  isAvailable: boolean;
  description: string;
  categoryTitle: string;
  weightGrams: number;
  photo: string;
  basalamUrl: string;
  updatedAt: string;
}

export interface BasalamSyncDiff {
  newProducts: BasalamSyncProduct[];
  updatedProducts: {
    localProductId: string;
    localName: string;
    localPriceRials: number;
    localStock: number;
    localDescription: string;
    remote: BasalamSyncProduct;
    priceChanged: boolean;
    stockChanged: boolean;
    descriptionChanged: boolean;
  }[];
  unchangedCount: number;
  totalRemote: number;
  syncedAt: string;
}

export type CustomerType = 'retail' | 'wholesale' | 'landscaper' | 'greenhouse';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  companyName?: string;
  nationalId?: string;
  city?: string;
  address?: string;
  type: CustomerType;
  notes?: string;
  /** Positive means customer owes Khakdaneh (بدهکار), negative means credit (بستانکار) */
  balanceRials: number;
  createdAt: string;
  updatedAt: string;
}

export type CrmInteractionType = 'call' | 'visit' | 'quote' | 'support' | 'followup';
export type CrmInteractionStatus = 'open' | 'done' | 'scheduled';

export interface CrmInteraction {
  id: string;
  customerId: string;
  customerName: string;
  type: CrmInteractionType;
  status: CrmInteractionStatus;
  summary: string;
  nextFollowUpDate?: string;
  createdAt: string;
}

export type PaymentMethod =
  | 'cash'
  | 'pos'
  | 'card_transfer'
  | 'online_gateway'
  | 'credit_check';

export type InvoiceStatus = 'paid' | 'partial' | 'unpaid' | 'awaiting_counter' | 'cancelled';

export interface InvoiceItem {
  productId: string;
  productCode: string;
  productName: string;
  unitLabel: string;
  quantity: number;
  unitPriceRials: number;
  lineTotalRials: number;
}

export interface SalesInvoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: InvoiceItem[];
  subtotalRials: number;
  discountRials: number;
  shippingRials: number;
  taxRials: number;
  totalRials: number;
  paidAmountRials: number;
  paymentMethod: PaymentMethod;
  paymentRef?: string;
  cardLast4?: string;
  status: InvoiceStatus;
  origin?: 'kiosk' | 'staff_pos';
  promoCodeUsed?: string;
  issuedByName?: string;
  issuedByRole?: UserRole;
  notes?: string;
  createdAt: string;
  createdAtJalali: string;
}

export interface DiscountCode {
  id: string;
  code: string;
  title: string;
  discountPercent: number;
  occasionId?: string;
  categoryId?: string;
  minOrderRials: number;
  active: boolean;
  usageCount: number;
  expiresAtJalali?: string;
  createdAt: string;
}

export interface IranianOccasion {
  id: string;
  title: string;
  month: number;
  day: number;
  durationDays: number;
  categoryHint: string;
  suggestedCodePrefix: string;
  suggestedDiscountPct: number;
  recommendedAction: 'both' | 'discount_code' | 'special_offer';
  marketingTip: string;
  isCustom?: boolean;
  dismissedForYear?: number;
}

export type AccountingEntryType = 'income' | 'expense' | 'receivable_payment';

export type AccountingCategory =
  | 'sales_revenue'
  | 'receivable_settlement'
  | 'inventory_purchase'
  | 'shipping_logistics'
  | 'rent_utilities'
  | 'salary_wages'
  | 'marketing'
  | 'other_income'
  | 'other_expense';

export interface AccountingEntry {
  id: string;
  type: AccountingEntryType;
  category: AccountingCategory;
  categoryLabel: string;
  title: string;
  amountRials: number;
  paymentMethod: PaymentMethod;
  referenceInvoiceId?: string;
  customerId?: string;
  customerName?: string;
  recordedByName?: string;
  notes?: string;
  createdAt: string;
  createdAtJalali: string;
}

export type UserRole =
  | 'general_manager'
  | 'store_manager'
  | 'finance_manager'
  | 'sales_staff'
  | 'accounting_staff'
  | 'customer';

export interface StaffUser {
  id: string;
  fullName: string;
  username: string;
  role: Exclude<UserRole, 'customer'>;
  pinSalt: string;
  pinHash: string;
  active: boolean;
  createdAt: string;
}

export interface AppSession {
  mode: 'kiosk' | 'staff';
  role: UserRole;
  staffUserId?: string;
  displayName: string;
  customerId?: string;
  customerMobile?: string;
}

export type CurrencyDisplayUnit = 'toman' | 'rial';

export type ActiveTab =
  | 'dashboard'
  | 'store'
  | 'appointments'
  | 'crm'
  | 'products_hub'
  | 'finance_hub'
  | 'reports'
  | 'product_detail'
  | 'access_control';

export type ServiceAppointmentType = 'repotting' | 'plant_checkup';
export type ServiceAppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface ServiceAppointment {
  id: string;
  appointmentCode: string;
  serviceType: ServiceAppointmentType;
  customerId: string;
  customerName: string;
  customerPhone: string;
  preferredDateJalali: string;
  timeSlot: string;
  visitLocation: 'in_store' | 'on_site';
  plantName: string;
  potSizeOrCount: string;
  symptomsOrNotes?: string;
  estimatedFeeRials: number;
  status: ServiceAppointmentStatus;
  createdAt: string;
  createdAtJalali: string;
}

export type ChequeDirection = 'received' | 'paid';
export type ChequeStatus = 'pending' | 'cleared' | 'bounced' | 'endorsed';

export interface ChequeRecord {
  id: string;
  direction: ChequeDirection;
  sayadiId: string;
  chequeNumber: string;
  bankName: string;
  partyName: string;
  customerId?: string;
  amountRials: number;
  dueDateJalali: string;
  status: ChequeStatus;
  notes?: string;
  createdAt: string;
  createdAtJalali: string;
}

export interface SupplierPurchase {
  id: string;
  invoiceNumber: string;
  supplierName: string;
  supplierPhone?: string;
  description: string;
  totalRials: number;
  paidRials: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  createdAt: string;
  createdAtJalali: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
  unitPriceRials: number;
}

export interface AbandonedCart {
  id: string;
  customerName?: string;
  customerPhone: string;
  items: CartItem[];
  totalRials: number;
  updatedAt: string;
  status: 'abandoned' | 'converted' | 'cleared';
}



