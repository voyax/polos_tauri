// 测量数值与头围显示的公共规则（纯函数）
//
// 头围可以为空：关闭「头围测量」后新建的记录不录入头围（数据库中为 NULL）。
// 所有显示、图表、导出都通过这里的函数取值，避免把空值当成 0 或 NaN。

import { getPercentileBand, HC_MAX_MONTH, type HCGender, type PercentileBand } from "@/lib/data/hc-percentiles";
import { daysToMonths } from "./corrected-age";

/** 有效测量值：有限且大于 0 */
export function isValidMeasurementValue(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** 输入文本 → 测量值；空白、非数字、无穷大、小于等于 0 均为 null */
export function parseMeasurementValue(text: string | null | undefined): number | null {
  if (text === null || text === undefined || text.trim() === "") return null;
  const value = Number(text);
  return isValidMeasurementValue(value) ? value : null;
}

export interface MeasurementValues {
  length: number;
  width: number;
  diagonalA: number;
  diagonalB: number;
  /** undefined：不写入；null：未测 */
  headCircumference?: number | null;
}

/** 保存前的最终校验，返回错误信息；通过时返回 null */
export function validateMeasurementValues(data: MeasurementValues): string | null {
  const lines = [data.length, data.width, data.diagonalA, data.diagonalB];
  if (!lines.every(isValidMeasurementValue)) return "径线测量值须为大于 0 的有效数字";
  const hc = data.headCircumference;
  if (hc !== undefined && hc !== null && !isValidMeasurementValue(hc)) return "头围须为大于 0 的有效数字";
  return null;
}

/** 未测头围的显示文字 */
export const HC_NOT_MEASURED = "未测";

interface WithHeadCircumference {
  headCircumference?: number | null;
}

/** 可显示的头围（mm）：关闭头围测量或该次未测时为 null */
export function visibleHeadCircumference(m: WithHeadCircumference, enabled: boolean): number | null {
  return enabled && isValidMeasurementValue(m.headCircumference) ? m.headCircumference : null;
}

/** 头围显示文字（mm，1 位小数）；未测时显示「未测」 */
export function formatHeadCircumference(value: number | null | undefined): string {
  return isValidMeasurementValue(value) ? value.toFixed(1) : HC_NOT_MEASURED;
}

/** 头围百分位等级（头围单位 mm）；未测或超出 0～3 岁参考范围时为 null */
export function headCircumferenceBand(
  headCircumference: number | null | undefined,
  correctedAgeDays: number,
  gender: HCGender
): PercentileBand | null {
  if (!isValidMeasurementValue(headCircumference)) return null;
  return getPercentileBand(headCircumference / 10, daysToMonths(correctedAgeDays), gender);
}

/**
 * 头围生长曲线可用的测量点：已测，且月龄在参考范围（0～36 月）内。
 * 结果为空时不应显示生长曲线。
 */
export function headCircumferenceChartPoints<T extends WithHeadCircumference & { correctedAgeDays: number }>(
  measurements: T[],
  enabled = true
): (T & { headCircumference: number })[] {
  if (!enabled) return [];
  return measurements.filter((m): m is T & { headCircumference: number } => {
    const month = daysToMonths(m.correctedAgeDays);
    return isValidMeasurementValue(m.headCircumference) && Number.isFinite(month) && month <= HC_MAX_MONTH;
  });
}
