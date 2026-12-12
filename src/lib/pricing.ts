export interface PricingRuleLike {
  paperSize: string;
  isColor: boolean;
  isDuplex: boolean;
  perPagePrice: number;
  minimumOrder?: number;
}

export const PAPER_SIZES = ["A4", "Legal", "A3", "4x6"] as const;
export type PaperSizeOption = (typeof PAPER_SIZES)[number];

/**
 * Parses a page range string (e.g. "all", "1-5", "1-3, 7, 9-10") against a
 * document's total page count and returns the exact number of unique pages
 * that will be printed.
 */
export function parsePageRange(
  pageRange: string | undefined | null,
  totalPages: number
): { count: number; isValid: boolean } {
  const safeTotal = Math.max(1, Math.floor(totalPages || 1));
  const raw = (pageRange || "all").trim().toLowerCase();
  if (!raw || raw === "all") {
    return { count: safeTotal, isValid: true };
  }

  const selected = new Set<number>();
  const parts = raw.split(",");
  let hasInvalidToken = false;

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    if (trimmed.includes("-")) {
      const segments = trimmed.split("-").map((s) => s.trim());
      if (segments.length !== 2) {
        hasInvalidToken = true;
        continue;
      }
      const start = parseInt(segments[0], 10);
      const end = parseInt(segments[1], 10);
      if (
        !Number.isNaN(start) &&
        !Number.isNaN(end) &&
        /^\d+$/.test(segments[0]) &&
        /^\d+$/.test(segments[1]) &&
        start >= 1 &&
        end >= start &&
        start <= safeTotal
      ) {
        const clampedEnd = Math.min(end, safeTotal);
        for (let p = start; p <= clampedEnd; p++) {
          selected.add(p);
        }
      } else {
        hasInvalidToken = true;
      }
    } else if (/^\d+$/.test(trimmed)) {
      const single = parseInt(trimmed, 10);
      if (!Number.isNaN(single) && single >= 1 && single <= safeTotal) {
        selected.add(single);
      } else {
        hasInvalidToken = true;
      }
    } else {
      hasInvalidToken = true;
    }
  }

  if (selected.size === 0) {
    return { count: safeTotal, isValid: false };
  }
  return { count: selected.size, isValid: !hasInvalidToken };
}

export function countPagesInRange(pageRange: string | undefined | null, totalPages: number): number {
  return parsePageRange(pageRange, totalPages).count;
}

/**
 * Resolves the fallback per-page price when an explicit PricingRule row
 * does not exist for a given paperSize/color/duplex combination.
 */
export function getFallbackRate(
  paperSize: string,
  isColor: boolean,
  isDuplex: boolean
): number {
  if (paperSize === "Legal") {
    if (isColor) return isDuplex ? 20.0 : 12.0;
    return isDuplex ? 5.0 : 3.0;
  }
  if (paperSize === "A3") {
    if (isColor) return isDuplex ? 35.0 : 20.0;
    return isDuplex ? 8.0 : 5.0;
  }
  if (paperSize === "4x6") {
    return 15.0;
  }
  // Default A4
  return isColor ? (isDuplex ? 18.0 : 10.0) : isDuplex ? 3.0 : 2.0;
}

/**
 * Resolves the active per-page rate and minimum order from a shop's pricing rules.
 */
export function resolveRateForOptions(
  pricingRules: PricingRuleLike[] | undefined,
  paperSize: string,
  isColor: boolean,
  isDuplex: boolean
): { perPagePrice: number; minimumOrder: number } {
  const exact = pricingRules?.find(
    (r) =>
      r.paperSize === paperSize &&
      r.isColor === isColor &&
      r.isDuplex === isDuplex
  );
  if (exact) {
    return {
      perPagePrice: exact.perPagePrice,
      minimumOrder: exact.minimumOrder ?? 2.0,
    };
  }

  // Fallback to minimumOrder defined on matching paperSize/color rules if available
  const samePaperColor = pricingRules?.find(
    (r) => r.paperSize === paperSize && r.isColor === isColor && typeof r.minimumOrder === "number"
  );
  const samePaper = pricingRules?.find(
    (r) => r.paperSize === paperSize && typeof r.minimumOrder === "number"
  );
  const fallbackRate = getFallbackRate(paperSize, isColor, isDuplex);
  const fallbackMin =
    samePaperColor?.minimumOrder ??
    samePaper?.minimumOrder ??
    (paperSize === "4x6" ? 2.0 : fallbackRate);
  return {
    perPagePrice: fallbackRate,
    minimumOrder: fallbackMin,
  };
}

/**
 * Calculates total price for a print job respecting page range, duplex sheets,
 * copies, paper size, color mode, and minimum order.
 */
export function calculatePrintPrice(params: {
  pricingRules?: PricingRuleLike[];
  paperSize: string;
  isColor: boolean;
  isDuplex: boolean;
  totalPages: number;
  pageRange?: string;
  copies: number;
  applyMinOrder?: boolean;
}): {
  selectedPages: number;
  chargeableUnits: number;
  perPagePrice: number;
  minimumOrder: number;
  subtotal: number;
  totalAmount: number;
} {
  const {
    pricingRules,
    paperSize,
    isColor,
    isDuplex,
    totalPages,
    pageRange = "all",
    copies,
    applyMinOrder = true,
  } = params;

  const selectedPages = countPagesInRange(pageRange, totalPages);
  const effectiveDuplex = paperSize === "4x6" ? false : isDuplex;
  const chargeableUnits = effectiveDuplex ? Math.ceil(selectedPages / 2) : selectedPages;
  const safeCopies = Math.max(1, Math.floor(copies || 1));
  const { perPagePrice, minimumOrder } = resolveRateForOptions(
    pricingRules,
    paperSize,
    isColor,
    effectiveDuplex
  );

  const subtotal = chargeableUnits * perPagePrice * safeCopies;
  const totalAmount = applyMinOrder ? Math.max(minimumOrder, subtotal) : subtotal;

  return {
    selectedPages,
    chargeableUnits,
    perPagePrice,
    minimumOrder,
    subtotal,
    totalAmount,
  };
}
