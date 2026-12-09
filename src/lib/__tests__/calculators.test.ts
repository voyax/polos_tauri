import { describe, expect, it } from "vitest";
import {
  calculateHeadIndices,
  calculateCorrectedAgeDays,
  shouldUseCorrectedAge,
  formatAgeDays,
  formatCR,
  formatCVAI,
  formatGestationalAge,
  gradeCR,
  gradeCVAI,
} from "@/lib/calculators";
import {
  HC_BOYS,
  HC_GIRLS,
  getHCData,
  getSmoothedHCData,
  PERCENTILE_KEYS,
  getPercentileValue,
  getPercentileBand,
} from "@/lib/data/hc-percentiles";

describe("报告模板示例", () => {
  // W 128.5, L 157.0, D1 157.0, D2 149.9 → CR 81.8 轻度长头, CVAI 4.5 轻度斜头
  const indices = calculateHeadIndices({ width: 128.5, length: 157.0, diagonalA: 157.0, diagonalB: 149.9 });

  it("CR 81.8 → 轻度长头", () => {
    expect(formatCR(indices.cr)).toBe("81.8");
    expect(gradeCR(indices.cr).name).toBe("轻度长头");
  });

  it("CVAI 4.5 → 轻度斜头", () => {
    expect(formatCVAI(indices.cvai)).toBe("4.5");
    expect(gradeCVAI(indices.cvai).name).toBe("轻度斜头");
  });

  it("年龄 5月26天，孕周 40-0周", () => {
    expect(formatAgeDays(calculateCorrectedAgeDays("2024-10-12", 280, "2025-04-09"))).toBe("5月26天");
    expect(formatGestationalAge(280, "-")).toBe("40-0周");
  });
});

describe("CR 分级阈值", () => {
  const cases: [number, string][] = [
    [75.9, "重度长头"],
    [76, "中度长头"],
    [78.9, "中度长头"],
    [79, "轻度长头"],
    [81.9, "轻度长头"],
    [81.96, "正常"], // 显示为 82.0
    [82, "正常"],
    [87, "正常"],
    [87.1, "轻度短头"],
    [92, "轻度短头"],
    [92.1, "中度短头"],
    [95, "中度短头"],
    [95.1, "重度短头"],
  ];
  it.each(cases)("CR %s → %s", (cr, name) => {
    expect(gradeCR(cr).name).toBe(name);
  });
});

describe("CVAI 分级阈值", () => {
  const cases: [number, string][] = [
    [0, "正常"],
    [3.44, "正常"],
    [3.46, "轻度斜头"], // 显示为 3.5，按显示值评级
    [3.5, "轻度斜头"],
    [6.24, "轻度斜头"],
    [6.25, "中度斜头"],
    [8.74, "中度斜头"],
    [8.75, "重度斜头"],
    [15, "重度斜头"],
  ];
  it.each(cases)("CVAI %s → %s", (cvai, name) => {
    expect(gradeCVAI(cvai).name).toBe(name);
  });
});

describe("WS/T 423-2022 头围百分位", () => {
  it("覆盖 0～24 月逐月及 27/30/33/36 月", () => {
    const months = [...Array.from({ length: 25 }, (_, i) => i), 27, 30, 33, 36];
    expect(HC_BOYS.map((r) => r.month)).toEqual(months);
    expect(HC_GIRLS.map((r) => r.month)).toEqual(months);
  });

  it("表格点取原值，表格之间线性插值（含 24 月后 3 月间隔）", () => {
    const boys = getHCData("male");
    expect(getPercentileValue(boys, 3, "P50")).toBe(40.5);
    expect(getPercentileValue(boys, 2.5, "P50")).toBeCloseTo((39.1 + 40.5) / 2, 6);
    // 24 → 27 月：48.3 → 48.7
    expect(getPercentileValue(boys, 25.5, "P50")).toBeCloseTo(48.5, 6);
    expect(getPercentileValue(getHCData("female"), 36, "P97")).toBe(51.1);
    expect(getPercentileValue(boys, 36.5, "P50")).toBeNull();
  });

  it("五等级划分", () => {
    // 女童 6 月：P3 40.0 P25 41.4 P75 43.0 P97 44.5
    expect(getPercentileBand(39.9, 6, "female")?.level).toBe("下");
    expect(getPercentileBand(40.0, 6, "female")?.level).toBe("中下");
    expect(getPercentileBand(41.4, 6, "female")?.level).toBe("中");
    expect(getPercentileBand(43.0, 6, "female")?.level).toBe("中上");
    expect(getPercentileBand(44.5, 6, "female")?.level).toBe("上");
  });
});

describe("矫正年龄", () => {
  it("仅孕周 < 37 周矫正", () => {
    expect(calculateCorrectedAgeDays("2025-01-01", 259, "2025-03-01")).toBe(59);
    expect(calculateCorrectedAgeDays("2025-01-01", 245, "2025-03-01")).toBe(59 - 35);
    expect(shouldUseCorrectedAge("2025-01-01", 259, "2025-03-01")).toBe(false);
    expect(shouldUseCorrectedAge("2025-01-01", 245, "2025-03-01")).toBe(true);
  });

  it("实际年龄满 24 月后不再矫正", () => {
    expect(shouldUseCorrectedAge("2023-01-01", 245, "2025-01-02")).toBe(false);
    expect(calculateCorrectedAgeDays("2023-01-01", 245, "2025-01-02")).toBe(732);
  });
});

describe("smoothed HC curves (drawing only)", () => {
  for (const gender of ["male", "female"] as const) {
    it(`${gender}: stays within 0.05 cm of the table and grows smoothly`, () => {
      const raw = getHCData(gender);
      const smooth = getSmoothedHCData(gender);
      for (const key of PERCENTILE_KEYS) {
        raw.forEach((r, i) => expect(Math.abs(smooth[i][key] - r[key])).toBeLessThanOrEqual(0.05 + 1e-9));
        // 12～24 月逐月增量基本单调不增（原表舍入导致的跳动约 0.1 cm，平滑后 < 0.02 cm）
        for (let m = 13; m < 24; m++) {
          const inc0 = smooth[m][key] - smooth[m - 1][key];
          const inc1 = smooth[m + 1][key] - smooth[m][key];
          expect(inc1).toBeLessThanOrEqual(inc0 + 0.02);
        }
      }
    });
  }
});
