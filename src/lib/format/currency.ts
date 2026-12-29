export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isNegative = safe < 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(showDecimals ? abs : Math.round(abs));
  return `${isNegative ? "-" : ""}₹${formatted}`;
}

export function formatINRCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? "-" : "";
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(2)} L`;
  }
  return formatINR(safe);
}

export function getPeriodKey(dateInput?: string | Date): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function getPreviousPeriodKey(periodKey: string): string {
  const [yearStr, monthStr] = periodKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return periodKey;
  const prevDate = new Date(year, month - 2, 1);
  return `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
}

export function formatPeriodLabel(periodKey: string, lang: "en" | "hi" = "en"): string {
  const [yearStr, monthStr] = periodKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return periodKey;
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function daysUntilDate(dateStr: string, fromDateStr?: string): number {
  const from = fromDateStr ? new Date(fromDateStr) : new Date();
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return 9999;
  const startUTC = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const targetUTC = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.ceil((targetUTC - startUTC) / (1000 * 60 * 60 * 24));
}

export function nextOccurrenceDays(monthDayDateStr: string, fromDateStr?: string): {
  daysRemaining: number;
  nextDate: string;
} {
  const from = fromDateStr ? new Date(fromDateStr) : new Date();
  const parsed = new Date(monthDayDateStr);
  if (Number.isNaN(parsed.getTime())) {
    return { daysRemaining: 9999, nextDate: monthDayDateStr };
  }
  const month = parsed.getMonth();
  const day = parsed.getDate();
  let candidate = new Date(from.getFullYear(), month, day);
  const fromMidnight = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (candidate < fromMidnight) {
    candidate = new Date(from.getFullYear() + 1, month, day);
  }
  const diffDays = Math.ceil(
    (Date.UTC(candidate.getFullYear(), candidate.getMonth(), candidate.getDate()) -
      Date.UTC(fromMidnight.getFullYear(), fromMidnight.getMonth(), fromMidnight.getDate())) /
      (1000 * 60 * 60 * 24)
  );
  const nextDate = `${candidate.getFullYear()}-${String(candidate.getMonth() + 1).padStart(2, "0")}-${String(
    candidate.getDate()
  ).padStart(2, "0")}`;
  return { daysRemaining: diffDays, nextDate };
}
