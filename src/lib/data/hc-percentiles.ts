/**
 * 0～3 岁儿童年龄别头围百分位数值（单位：cm）
 *
 * 来源：WS/T 423-2022《7 岁以下儿童生长标准》
 *   - 表 A.11 0～3 岁男童年龄别头围的百分位数值
 *   - 表 A.12 0～3 岁女童年龄别头围的百分位数值
 *
 * 年龄为整月：0～24 月逐月，之后为 27、30、33、36 月（2岁3月、2岁6月、2岁9月、3岁）。
 * 表格之间的年龄采用线性插值。
 */

export const HC_STANDARD_LABEL = "WS/T 423-2022";

export type PercentileKey = "P3" | "P10" | "P25" | "P50" | "P75" | "P90" | "P97";

export const PERCENTILE_KEYS: PercentileKey[] = ["P3", "P10", "P25", "P50", "P75", "P90", "P97"];

export interface HCPercentileRow {
  /** 年龄（整月） */
  month: number;
  P3: number;
  P10: number;
  P25: number;
  P50: number;
  P75: number;
  P90: number;
  P97: number;
}

type Row = [number, number, number, number, number, number, number, number];

function toRows(rows: Row[]): HCPercentileRow[] {
  return rows.map(([month, P3, P10, P25, P50, P75, P90, P97]) => ({
    month, P3, P10, P25, P50, P75, P90, P97,
  }));
}

// 表 A.11 0～3 岁男童年龄别头围的百分位数值
//               月龄   P3    P10   P25   P50   P75   P90   P97
export const HC_BOYS: HCPercentileRow[] = toRows([
  [0,  31.9, 32.7, 33.4, 34.3, 35.2, 36.0, 36.8],
  [1,  34.8, 35.5, 36.2, 37.0, 37.8, 38.5, 39.2],
  [2,  36.9, 37.6, 38.3, 39.1, 39.9, 40.6, 41.3],
  [3,  38.3, 39.0, 39.7, 40.5, 41.3, 42.0, 42.7],
  [4,  39.4, 40.1, 40.8, 41.6, 42.4, 43.1, 43.9],
  [5,  40.3, 41.0, 41.7, 42.5, 43.4, 44.1, 44.9],
  [6,  41.1, 41.8, 42.5, 43.4, 44.2, 44.9, 45.7],
  [7,  41.8, 42.5, 43.2, 44.0, 44.9, 45.6, 46.4],
  [8,  42.4, 43.1, 43.8, 44.6, 45.5, 46.2, 47.0],
  [9,  42.8, 43.5, 44.3, 45.1, 46.0, 46.7, 47.5],
  [10, 43.2, 43.9, 44.7, 45.5, 46.4, 47.1, 47.9],
  [11, 43.6, 44.3, 45.0, 45.8, 46.7, 47.5, 48.3],
  [12, 43.8, 44.6, 45.3, 46.1, 47.0, 47.8, 48.6], // 1岁
  [13, 44.1, 44.8, 45.5, 46.4, 47.2, 48.0, 48.8],
  [14, 44.3, 45.0, 45.8, 46.6, 47.5, 48.2, 49.0],
  [15, 44.5, 45.2, 46.0, 46.8, 47.7, 48.5, 49.3],
  [16, 44.7, 45.4, 46.2, 47.0, 47.9, 48.7, 49.4],
  [17, 44.9, 45.6, 46.3, 47.2, 48.0, 48.8, 49.6],
  [18, 45.1, 45.8, 46.5, 47.4, 48.2, 49.0, 49.8],
  [19, 45.2, 46.0, 46.7, 47.5, 48.4, 49.2, 50.0],
  [20, 45.4, 46.1, 46.9, 47.7, 48.6, 49.4, 50.2],
  [21, 45.6, 46.3, 47.0, 47.9, 48.8, 49.6, 50.4],
  [22, 45.7, 46.5, 47.2, 48.1, 48.9, 49.7, 50.5],
  [23, 45.9, 46.6, 47.4, 48.2, 49.1, 49.9, 50.7],
  [24, 46.0, 46.7, 47.5, 48.3, 49.2, 50.0, 50.8], // 2岁
  [27, 46.3, 47.1, 47.8, 48.7, 49.5, 50.4, 51.2], // 2岁3月
  [30, 46.6, 47.3, 48.1, 48.9, 49.8, 50.6, 51.5], // 2岁6月
  [33, 46.8, 47.5, 48.3, 49.2, 50.0, 50.9, 51.7], // 2岁9月
  [36, 47.0, 47.7, 48.5, 49.3, 50.2, 51.1, 51.9], // 3岁
]);

// 表 A.12 0～3 岁女童年龄别头围的百分位数值
//               月龄   P3    P10   P25   P50   P75   P90   P97
export const HC_GIRLS: HCPercentileRow[] = toRows([
  [0,  31.5, 32.3, 33.1, 33.9, 34.8, 35.6, 36.3],
  [1,  34.2, 34.9, 35.6, 36.3, 37.1, 37.8, 38.5],
  [2,  36.2, 36.8, 37.5, 38.2, 39.0, 39.6, 40.3],
  [3,  37.5, 38.1, 38.8, 39.5, 40.3, 41.0, 41.6],
  [4,  38.5, 39.1, 39.8, 40.6, 41.4, 42.1, 42.7],
  [5,  39.3, 40.0, 40.7, 41.5, 42.3, 43.0, 43.7],
  [6,  40.0, 40.7, 41.4, 42.2, 43.0, 43.8, 44.5],
  [7,  40.7, 41.4, 42.1, 42.9, 43.7, 44.5, 45.2],
  [8,  41.2, 42.0, 42.7, 43.5, 44.3, 45.0, 45.8],
  [9,  41.7, 42.4, 43.2, 44.0, 44.8, 45.6, 46.3],
  [10, 42.1, 42.9, 43.6, 44.4, 45.2, 46.0, 46.8],
  [11, 42.5, 43.2, 44.0, 44.8, 45.6, 46.4, 47.1],
  [12, 42.8, 43.5, 44.3, 45.1, 45.9, 46.7, 47.5], // 1岁
  [13, 43.1, 43.8, 44.5, 45.4, 46.2, 47.0, 47.8],
  [14, 43.3, 44.1, 44.8, 45.6, 46.5, 47.3, 48.0],
  [15, 43.5, 44.3, 45.0, 45.9, 46.7, 47.5, 48.3],
  [16, 43.7, 44.5, 45.2, 46.1, 46.9, 47.7, 48.5],
  [17, 43.9, 44.6, 45.4, 46.2, 47.1, 47.9, 48.7],
  [18, 44.1, 44.8, 45.6, 46.4, 47.3, 48.1, 48.8],
  [19, 44.2, 45.0, 45.7, 46.6, 47.4, 48.2, 49.0],
  [20, 44.4, 45.1, 45.9, 46.7, 47.6, 48.4, 49.2],
  [21, 44.6, 45.3, 46.1, 46.9, 47.8, 48.6, 49.4],
  [22, 44.7, 45.4, 46.2, 47.1, 47.9, 48.7, 49.5],
  [23, 44.8, 45.6, 46.3, 47.2, 48.1, 48.9, 49.7],
  [24, 45.0, 45.7, 46.5, 47.3, 48.2, 49.0, 49.8], // 2岁
  [27, 45.3, 46.0, 46.8, 47.6, 48.5, 49.3, 50.2], // 2岁3月
  [30, 45.5, 46.3, 47.1, 47.9, 48.8, 49.7, 50.5], // 2岁6月
  [33, 45.8, 46.6, 47.3, 48.2, 49.1, 49.9, 50.8], // 2岁9月
  [36, 46.1, 46.8, 47.6, 48.5, 49.4, 50.3, 51.1], // 3岁
]);

/** 参考数据覆盖的最大月龄 */
export const HC_MAX_MONTH = 36;

export type HCGender = "male" | "female";

/**
 * 按性别获取头围百分位数据
 */
export function getHCData(gender: HCGender): HCPercentileRow[] {
  return gender === "male" ? HC_BOYS : HC_GIRLS;
}

/**
 * 获取指定月龄的百分位值（表格年龄之间线性插值，含 24 月后的 3 月间隔）
 * 超出 0～36 月范围返回 null
 */
export function getPercentileValue(
  data: HCPercentileRow[],
  ageMonths: number,
  percentile: PercentileKey
): number | null {
  if (!Number.isFinite(ageMonths) || data.length === 0) return null;
  const first = data[0];
  const last = data[data.length - 1];
  if (ageMonths < first.month || ageMonths > last.month) return null;

  for (let i = 0; i < data.length - 1; i++) {
    const lo = data[i];
    const hi = data[i + 1];
    if (ageMonths >= lo.month && ageMonths <= hi.month) {
      const fraction = (ageMonths - lo.month) / (hi.month - lo.month);
      return lo[percentile] + (hi[percentile] - lo[percentile]) * fraction;
    }
  }
  return last[percentile];
}

/**
 * 获取指定月龄的全部百分位值（插值）
 */
export function getPercentilesAt(
  gender: HCGender,
  ageMonths: number
): Record<PercentileKey, number> | null {
  const data = getHCData(gender);
  const result = {} as Record<PercentileKey, number>;
  for (const key of PERCENTILE_KEYS) {
    const v = getPercentileValue(data, ageMonths, key);
    if (v === null) return null;
    result[key] = v;
  }
  return result;
}

/** 百分位等级（WS/T 423-2022 表 1，五等级划分） */
export type PercentileBandLevel = "上" | "中上" | "中" | "中下" | "下";

export interface PercentileBand {
  level: PercentileBandLevel;
  /** 百分位区间描述，如 "P25～P75" */
  range: string;
}

/**
 * 计算头围所处的百分位等级
 * ≥P97 上；P75～P97 中上；P25～P75 中；P3～P25 中下；<P3 下
 */
export function getPercentileBand(
  hc: number,
  ageMonths: number,
  gender: HCGender
): PercentileBand | null {
  const p = getPercentilesAt(gender, ageMonths);
  if (!p) return null;

  if (hc >= p.P97) return { level: "上", range: "≥P97" };
  if (hc >= p.P75) return { level: "中上", range: "P75～P97" };
  if (hc >= p.P25) return { level: "中", range: "P25～P75" };
  if (hc >= p.P3) return { level: "中下", range: "P3～P25" };
  return { level: "下", range: "<P3" };
}
