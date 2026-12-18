import { Download, RotateCcw, Search, Upload } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  CurrencyDisplayUnit,
  ExchangeRateSnapshot,
  PriceChangeRecord,
} from '../types';
import { formatJalaliDateTime, formatPersianNumber, formatPriceDisplay } from '../utils/formatters';

interface HistoryViewProps {
  usdHistory: ExchangeRateSnapshot[];
  priceHistory: PriceChangeRecord[];
  currencyUnit: CurrencyDisplayUnit;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetDefaults: () => void;
}

export function HistoryView({
  usdHistory,
  priceHistory,
  currencyUnit,
  onExportBackup,
  onImportBackup,
  onResetDefaults,
}: HistoryViewProps) {
  const [searchLog, setSearchLog] = useState('');
  const [reasonFilter, setReasonFilter] = useState('all');
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const sortedUsd = useMemo(
    () => [...usdHistory].sort((a, b) => a.dateJalali.localeCompare(b.dateJalali)),
    [usdHistory],
  );

  const filteredPriceHistory = useMemo(() => {
    const q = searchLog.trim().toLowerCase();
    return priceHistory.filter((item) => {
      if (reasonFilter !== 'all' && item.reason !== reasonFilter) return false;
      if (q) {
        const hay = `${item.productName} ${item.productCode} ${item.reasonLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [priceHistory, searchLog, reasonFilter]);

  // SVG Chart dimensions
  const width = 820;
  const height = 240;
  const padX = 48;
  const padY = 24;

  const chartData = useMemo(() => {
    if (sortedUsd.length === 0) return { usdPath: '', usdtPath: '', points: [], minVal: 0, maxVal: 0 };
    const values = sortedUsd.flatMap((s) => [s.usdRials, s.usdtRials]);
    const minVal = Math.min(...values) * 0.992;
    const maxVal = Math.max(...values) * 1.008;
    const span = Math.max(1, maxVal - minVal);
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const points = sortedUsd.map((s, idx) => {
      const x =
        sortedUsd.length === 1
          ? padX + innerW / 2
          : padX + (idx / (sortedUsd.length - 1)) * innerW;
      const yUsd = padY + innerH - ((s.usdRials - minVal) / span) * innerH;
      const yUsdt = padY + innerH - ((s.usdtRials - minVal) / span) * innerH;
      return { x, yUsd, yUsdt, snap: s };
    });

    const usdPath = points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.yUsd.toFixed(1)}`)
      .join(' ');
    const usdtPath = points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.yUsdt.toFixed(1)}`)
      .join(' ');

    return { usdPath, usdtPath, points, minVal, maxVal };
  }, [sortedUsd]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            تاریخچه نرخ دلار و تغییرات قیمت محصولات
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            گزارش نوسانات تاریخی دلار و تتر به همراه سابقه کامل تغییرات قیمت کالاهای شرکت خاک دانه
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>پشتیبان کامل (JSON)</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" />
            <span>بازیابی پشتیبان</span>
            <input type="file" accept="application/json" onChange={handleFileChange} className="hidden" />
          </label>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>بازگشت به ۲۴ آذر</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-xs">
              <span className="text-red-800">بازنشانی کامل؟</span>
              <button
                type="button"
                onClick={() => {
                  onResetDefaults();
                  setConfirmReset(false);
                }}
                className="cursor-pointer font-bold text-red-700 underline"
              >
                بله
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer text-slate-600"
              >
                خیر
              </button>
            </div>
          )}
        </div>
      </div>

      {/* USD & Tether Rate History Chart + Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">نمودار تاریخچه قیمت دلار و تتر</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              مقایسه روند نرخ دلار آزاد و تتر ({formatPersianNumber(sortedUsd.length)} رکورد ثبت‌شده)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-700">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-700" />
              <span>دلار آزاد (USD)</span>
            </span>
            <span className="flex items-center gap-1.5 text-slate-700">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-600" />
              <span>تتر (USDT)</span>
            </span>
          </div>
        </div>

        <div className="relative overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-60 w-full min-w-[600px]">
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padY + (height - padY * 2) * t;
              return (
                <line
                  key={t}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
              );
            })}

            {chartData.usdtPath && (
              <path d={chartData.usdtPath} fill="none" stroke="#D97706" strokeWidth="2.2" />
            )}
            {chartData.usdPath && (
              <path d={chartData.usdPath} fill="none" stroke="#047857" strokeWidth="2.5" />
            )}

            {chartData.points.map((pt, idx) => (
              <g
                key={pt.snap.id}
                onMouseEnter={() => setHoveredPointIdx(idx)}
                onMouseLeave={() => setHoveredPointIdx(null)}
                className="cursor-pointer"
              >
                <circle cx={pt.x} cy={pt.yUsdt} r={hoveredPointIdx === idx ? 5 : 3} fill="#D97706" />
                <circle cx={pt.x} cy={pt.yUsd} r={hoveredPointIdx === idx ? 5.5 : 3.5} fill="#047857" />
              </g>
            ))}
          </svg>

          {hoveredPointIdx !== null && chartData.points[hoveredPointIdx] && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs">
              <span className="font-semibold text-slate-900">
                تاریخ: {chartData.points[hoveredPointIdx].snap.dateJalali}
              </span>
              <span className="tabular-nums text-emerald-800">
                دلار: {formatPriceDisplay(chartData.points[hoveredPointIdx].snap.usdRials, currencyUnit)}
              </span>
              <span className="tabular-nums text-amber-800">
                تتر: {formatPriceDisplay(chartData.points[hoveredPointIdx].snap.usdtRials, currencyUnit)}
              </span>
              <span className="text-slate-500">
                منبع: {chartData.points[hoveredPointIdx].snap.source}
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 max-h-64 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-right text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">تاریخ شمسی</th>
                <th className="px-3 py-2.5">نرخ پایانی دلار</th>
                <th className="px-3 py-2.5">کف / سقف روز دلار</th>
                <th className="px-3 py-2.5">نرخ تتر (USDT)</th>
                <th className="px-3 py-2.5">منبع و یادداشت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...sortedUsd].reverse().map((snap) => (
                <tr key={snap.id} className="hover:bg-slate-50">
                  <td className="tabular-nums px-3 py-2 font-medium text-slate-900">
                    {snap.dateJalali}
                  </td>
                  <td className="tabular-nums px-3 py-2 font-semibold text-emerald-800">
                    {formatPriceDisplay(snap.usdRials, currencyUnit)}
                  </td>
                  <td className="tabular-nums px-3 py-2 text-slate-500">
                    {snap.usdLowRials && snap.usdHighRials
                      ? `${formatPriceDisplay(snap.usdLowRials, currencyUnit, false)} — ${formatPriceDisplay(snap.usdHighRials, currencyUnit, false)}`
                      : '—'}
                  </td>
                  <td className="tabular-nums px-3 py-2 font-semibold text-amber-800">
                    {formatPriceDisplay(snap.usdtRials, currencyUnit)}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {snap.source}
                    {snap.note ? ` · ${snap.note}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Price Change History */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              تاریخچه تغییرات قیمت محصولات ({formatPersianNumber(priceHistory.length)} رویداد)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              ثبت خودکار تمام ویرایش‌های تکی، گروهی، درصدی، همگام‌سازی باسلام و تعدیل‌های ارزی تاییدشده
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchLog}
                onChange={(e) => setSearchLog(e.target.value)}
                placeholder="جستجوی کالا یا کد..."
                className="rounded-lg border border-slate-300 py-1.5 pr-8 pl-3 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <select
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="all">همه نوع تغییرات</option>
              <option value="manual_single">ویرایش تکی</option>
              <option value="percentage_adjust">تغییر درصدی</option>
              <option value="usd_rate_approved">تعدیل با نرخ دلار</option>
              <option value="usdt_rate_approved">تعدیل با نرخ تتر</option>
              <option value="basalam_sync">همگام‌سازی باسلام</option>
              <option value="initial_import">ثبت مبنای ۲۴ آذر</option>
            </select>
          </div>
        </div>

        <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-right text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">زمان ثبت</th>
                <th className="px-3 py-2.5">کد کالا</th>
                <th className="px-3 py-2.5">نام کالا</th>
                <th className="px-3 py-2.5">قیمت قبلی</th>
                <th className="px-3 py-2.5">قیمت جدید</th>
                <th className="px-3 py-2.5">درصد تغییر</th>
                <th className="px-3 py-2.5">علت تغییر</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPriceHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    سابقه‌ای مطابق جستجوی شما ثبت نشده است.
                  </td>
                </tr>
              ) : (
                filteredPriceHistory.slice(0, 200).map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="tabular-nums px-3 py-2 text-slate-500">
                      {formatJalaliDateTime(rec.createdAt)}
                    </td>
                    <td className="px-3 py-2">
                      <span dir="ltr" className="font-mono-code text-slate-700">
                        {rec.productCode}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900">{rec.productName}</td>
                    <td className="tabular-nums px-3 py-2 text-slate-500">
                      {rec.oldPriceRials > 0
                        ? formatPriceDisplay(rec.oldPriceRials, currencyUnit)
                        : '—'}
                    </td>
                    <td className="tabular-nums px-3 py-2 font-semibold text-slate-900">
                      {rec.newPriceRials > 0
                        ? formatPriceDisplay(rec.newPriceRials, currencyUnit)
                        : '—'}
                    </td>
                    <td
                      dir="ltr"
                      className={`tabular-nums px-3 py-2 text-right font-medium ${
                        rec.changePercent > 0
                          ? 'text-emerald-700'
                          : rec.changePercent < 0
                            ? 'text-red-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {rec.changePercent !== 0
                        ? `${rec.changePercent > 0 ? '+' : ''}${rec.changePercent.toFixed(1)}%`
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{rec.reasonLabel}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
