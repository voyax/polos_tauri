import { describe, expect, it } from "vitest";
import {
  isValidMeasurementValue,
  parseMeasurementValue,
  validateMeasurementValues,
  visibleHeadCircumference,
  formatHeadCircumference,
  headCircumferenceBand,
  headCircumferenceChartPoints,
  HC_NOT_MEASURED,
} from "@/lib/calculators";
import { getPercentileBand } from "@/lib/data/hc-percentiles";
import { rowToMeasurement, type MeasurementRow } from "@/lib/database/measurement";
import {
  buildSchema,
  headCircumferenceMode,
  headCircumferenceToSave,
} from "@/pages/measurement/measurement-form-schema";

describe("测量数值校验", () => {
  it("只接受有限且大于 0 的数字", () => {
    expect(isValidMeasurementValue(157)).toBe(true);
    for (const v of [0, -1, NaN, Infinity, -Infinity, null, undefined, "157"]) {
      expect(isValidMeasurementValue(v)).toBe(false);
    }
  });

  it("解析输入文本", () => {
    expect(parseMeasurementValue("157.5")).toBe(157.5);
    expect(parseMeasurementValue(" 420 ")).toBe(420);
    for (const text of ["", "   ", "abc", "0", "-5", "Infinity", "NaN", null, undefined]) {
      expect(parseMeasurementValue(text)).toBeNull();
    }
  });

  it("保存前校验：径线必须有效，头围可以不写或未测", () => {
    const lines = { length: 157, width: 128.5, diagonalA: 157, diagonalB: 149.9 };
    expect(validateMeasurementValues(lines)).toBeNull();
    expect(validateMeasurementValues({ ...lines, headCircumference: null })).toBeNull();
    expect(validateMeasurementValues({ ...lines, headCircumference: 420 })).toBeNull();
    expect(validateMeasurementValues({ ...lines, headCircumference: NaN })).toMatch("头围");
    expect(validateMeasurementValues({ ...lines, headCircumference: 0 })).toMatch("头围");
    expect(validateMeasurementValues({ ...lines, length: 0 })).toMatch("径线");
    expect(validateMeasurementValues({ ...lines, diagonalB: Infinity })).toMatch("径线");
    expect(validateMeasurementValues({ ...lines, width: NaN })).toMatch("径线");
  });
});

describe("头围显示", () => {
  it("关闭头围测量或未测时不显示数值", () => {
    expect(visibleHeadCircumference({ headCircumference: 420 }, true)).toBe(420);
    expect(visibleHeadCircumference({ headCircumference: 420 }, false)).toBeNull();
    expect(visibleHeadCircumference({ headCircumference: null }, true)).toBeNull();
    expect(visibleHeadCircumference({}, true)).toBeNull();
  });

  it("未测显示「未测」，不会出现 0 或 NaN", () => {
    expect(formatHeadCircumference(420)).toBe("420.0");
    expect(formatHeadCircumference(null)).toBe(HC_NOT_MEASURED);
    expect(formatHeadCircumference(undefined)).toBe(HC_NOT_MEASURED);
    expect(formatHeadCircumference(NaN)).toBe(HC_NOT_MEASURED);
  });

  it("未测头围没有百分位评价（不会被当成 0 归入「下」）", () => {
    expect(headCircumferenceBand(420, 179, "female")?.level).toBe("中");
    expect(headCircumferenceBand(null, 179, "female")).toBeNull();
    expect(headCircumferenceBand(undefined, 179, "female")).toBeNull();
    expect(getPercentileBand(0, 6, "female")).toBeNull();
    expect(getPercentileBand(NaN, 6, "female")).toBeNull();
    // 超出 0～3 岁参考范围
    expect(headCircumferenceBand(500, 40 * 30.4375, "male")).toBeNull();
  });

  it("数据库中的空头围读出为 null", () => {
    const row: MeasurementRow = {
      id: 1,
      infant_id: 1,
      measure_date: "2025-04-09",
      length: 157,
      width: 128.5,
      diagonal_a: 157,
      diagonal_b: 149.9,
      head_circumference: null,
      cr: 81.8,
      diff: 7.1,
      cvai: 4.5,
      corrected_age_days: 179,
      suggestions: null,
      other_head_shape: null,
      examiner: null,
      remark: null,
      created_at: "2025-04-09 01:00:00",
      updated_at: "2025-04-09 01:00:00",
    };
    expect(rowToMeasurement(row).headCircumference).toBeNull();
    expect(rowToMeasurement({ ...row, head_circumference: 420 }).headCircumference).toBe(420);
  });
});

describe("头围生长曲线的测量点", () => {
  const points = [
    { id: 1, correctedAgeDays: 60, headCircumference: 386 },
    { id: 2, correctedAgeDays: 120, headCircumference: null },
    { id: 3, correctedAgeDays: 179, headCircumference: 420 },
    { id: 4, correctedAgeDays: 40 * 30.4375, headCircumference: 500 }, // 超过 36 月
  ];

  it("只保留已测且在参考月龄内的记录", () => {
    expect(headCircumferenceChartPoints(points).map((p) => p.id)).toEqual([1, 3]);
  });

  it("关闭头围测量时没有可画的点", () => {
    expect(headCircumferenceChartPoints(points, false)).toEqual([]);
  });

  it("全部未测或全部超出范围时为空（不显示曲线）", () => {
    expect(headCircumferenceChartPoints([points[1]])).toEqual([]);
    expect(headCircumferenceChartPoints([points[3]])).toEqual([]);
    expect(headCircumferenceChartPoints([])).toEqual([]);
  });
});

describe("测量表单中的头围", () => {
  it("输入框状态由开关和原记录决定", () => {
    expect(headCircumferenceMode(true, false)).toBe("required");
    expect(headCircumferenceMode(true, true, 420)).toBe("required");
    expect(headCircumferenceMode(true, true, null)).toBe("optional");
    expect(headCircumferenceMode(true, true, undefined)).toBe("required"); // 原记录尚未读到
    expect(headCircumferenceMode(false, false)).toBe("hidden");
    expect(headCircumferenceMode(false, true, 420)).toBe("hidden");
  });

  it("保存值：隐藏时不改动原值，留空为未测", () => {
    expect(headCircumferenceToSave("420.04", "required")).toBe(420);
    expect(headCircumferenceToSave("", "optional")).toBeNull();
    expect(headCircumferenceToSave("415.26", "optional")).toBe(415.3);
    // 关闭头围测量：编辑旧记录时表单里仍带着原值，但不写回
    expect(headCircumferenceToSave("420.0", "hidden")).toBeUndefined();
    expect(headCircumferenceToSave("", "hidden")).toBeUndefined();
  });

  const values = {
    measureDate: "2025-04-09",
    width: "128.5",
    length: "157.0",
    diagonalA: "157.0",
    diagonalB: "149.9",
    headCircumference: "420.0",
    suggestionItems: [],
  };
  const errorsFor = (mode: Parameters<typeof buildSchema>[1], over: Partial<typeof values>) => {
    const result = buildSchema("2024-10-12", mode).safeParse({ ...values, ...over });
    return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  };

  it("开启时新建必填", () => {
    expect(errorsFor("required", {})).toEqual([]);
    expect(errorsFor("required", { headCircumference: "" })[0]).toBe("headCircumference: 请输入头围");
    expect(errorsFor("required", { headCircumference: "0" })[0]).toBe("headCircumference: 请输入大于 0 的数字");
    expect(errorsFor("required", { headCircumference: "100" })[0]).toMatch("头围应在 250～600 mm 之间");
  });

  it("补录时可留空，填写则须有效", () => {
    expect(errorsFor("optional", { headCircumference: "" })).toEqual([]);
    expect(errorsFor("optional", { headCircumference: "420" })).toEqual([]);
    expect(errorsFor("optional", { headCircumference: "-3" })[0]).toBe("headCircumference: 请输入大于 0 的数字");
  });

  it("关闭时不校验头围", () => {
    expect(errorsFor("hidden", { headCircumference: "" })).toEqual([]);
    expect(errorsFor("hidden", { headCircumference: "abc" })).toEqual([]);
  });

  it("径线始终须为大于 0 的有效数字", () => {
    expect(errorsFor("hidden", { width: "" })[0]).toBe("width: 请输入最大横径W");
    expect(errorsFor("hidden", { length: "Infinity" })[0]).toBe("length: 请输入大于 0 的数字");
    expect(errorsFor("hidden", { diagonalA: "0" })[0]).toBe("diagonalA: 请输入大于 0 的数字");
  });
});
