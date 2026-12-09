// 年龄 / 矫正月龄计算器
//
// 规则：
//   - 仅孕周 < 37 周（259 天）的早产儿使用矫正年龄；
//   - 且仅在实际年龄 < 24 月时矫正，之后使用实际年龄；
//   - 矫正天龄 = 实际天龄 − (280 − 孕期天数)，最小为 0。
// 月龄换算统一使用平均月长 30.4375 天（365.25 / 12），与生长曲线横轴一致。

import { parseISO, differenceInCalendarDays } from "date-fns";

const FULL_TERM_DAYS = 280; // 40周 × 7天
export const PRETERM_THRESHOLD_DAYS = 259; // 37周
export const DAYS_PER_MONTH = 30.4375;
export const CORRECTION_CUTOFF_DAYS = 24 * DAYS_PER_MONTH; // 24 月

type DateInput = Date | string;

const toDate = (d: DateInput): Date => (typeof d === "string" ? parseISO(d.slice(0, 10)) : d);

/** 实际天龄（按日历日计算，不受时区影响） */
export function calculateActualAgeDays(birthDate: DateInput, onDate: DateInput): number {
  return differenceInCalendarDays(toDate(onDate), toDate(birthDate));
}

/** 是否为需要矫正的早产儿（孕周 < 37 周） */
export function isPreterm(gestationalDays: number): boolean {
  return gestationalDays < PRETERM_THRESHOLD_DAYS;
}

/** 在指定日期是否应显示/使用矫正年龄 */
export function shouldUseCorrectedAge(
  birthDate: DateInput,
  gestationalDays: number,
  onDate: DateInput
): boolean {
  if (!isPreterm(gestationalDays)) return false;
  return calculateActualAgeDays(birthDate, onDate) < CORRECTION_CUTOFF_DAYS;
}

/**
 * 计算用于生长评估的天龄（早产儿 24 月内为矫正天龄，否则为实际天龄）
 */
export function calculateCorrectedAgeDays(
  birthDate: DateInput,
  gestationalDays: number,
  measureDate: DateInput
): number {
  const actualAgeDays = calculateActualAgeDays(birthDate, measureDate);
  if (!shouldUseCorrectedAge(birthDate, gestationalDays, measureDate)) {
    return Math.max(0, actualAgeDays);
  }
  const pretermDays = FULL_TERM_DAYS - gestationalDays;
  return Math.max(0, actualAgeDays - pretermDays);
}

/** 天龄 → 月龄（小数，用于图表横轴与百分位插值） */
export function daysToMonths(days: number): number {
  return days / DAYS_PER_MONTH;
}

/**
 * 将孕周+孕天转换为总天数
 */
export function gestationalToTotalDays(weeks: number, days: number): number {
  return weeks * 7 + days;
}

/**
 * 将总天数转换为孕周+孕天
 */
export function totalDaysToGestational(totalDays: number): { weeks: number; days: number } {
  return {
    weeks: Math.floor(totalDays / 7),
    days: totalDays % 7,
  };
}

/**
 * 格式化天龄为 "X月Y天"
 */
export function formatAgeDays(days: number): string {
  const safe = Math.max(0, Math.floor(days));
  const months = Math.floor(safe / DAYS_PER_MONTH);
  const remainingDays = Math.floor(safe - months * DAYS_PER_MONTH);
  if (months === 0) return `${remainingDays}天`;
  return `${months}月${remainingDays}天`;
}

/** 格式化矫正月龄（同 formatAgeDays） */
export const formatCorrectedAge = formatAgeDays;

/**
 * 格式化孕周显示
 * @param separator "+" → "38+2周"；"-" → "40-0周"（报告格式，始终显示天数）
 */
export function formatGestationalAge(totalDays: number, separator: "+" | "-" = "+"): string {
  const { weeks, days } = totalDaysToGestational(totalDays);
  if (separator === "-") return `${weeks}-${days}周`;
  if (days === 0) return `${weeks}周`;
  return `${weeks}+${days}周`;
}
