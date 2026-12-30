import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { buildXlsx, columnName, escapeXml, MAX_CELL_CHARS, sanitizeSheetName } from "@/lib/export/xlsx";
import { buildExportSheets, defaultExportFileName } from "@/lib/export/export-data";
import type { Infant, Measurement } from "@/types";

const infant = (over: Partial<Infant> = {}): Infant => ({
  id: 1,
  name: "测试宝宝",
  gender: "female",
  birthDate: "2024-10-12",
  gestationalDays: 280,
  phone: "13800138000",
  idNumber: "110101202410120021",
  ethnicity: "汉族",
  createdAt: "2024-12-20 02:30:00",
  updatedAt: "2024-12-20 02:30:00",
  ...over,
});

const measurement = (over: Partial<Measurement> = {}): Measurement => ({
  id: 1,
  infantId: 1,
  measureDate: "2025-04-09",
  length: 157,
  width: 128.5,
  diagonalA: 157,
  diagonalB: 149.9,
  headCircumference: 420,
  cr: (128.5 / 157) * 100,
  cvai: (7.1 / 157) * 100,
  correctedAgeDays: 179,
  suggestions: { items: ["tummy_time", "recheck"], recheckMonths: 1 },
  examiner: "测试医生",
  createdAt: "2025-04-09 01:00:00",
  updatedAt: "2025-04-09 01:00:00",
  ...over,
});

describe("xlsx helpers", () => {
  it("column names", () => {
    expect([0, 25, 26, 27, 51, 52, 701, 702].map(columnName)).toEqual([
      "A", "Z", "AA", "AB", "AZ", "BA", "ZZ", "AAA",
    ]);
  });
  it("escapes XML and strips control characters", () => {
    expect(escapeXml(`a<b>&"c"\u0001`)).toBe("a&lt;b&gt;&amp;&quot;c&quot;");
  });
  it("sanitizes sheet names", () => {
    expect(sanitizeSheetName("a/b:c")).toBe("a b c");
    expect(sanitizeSheetName("x".repeat(40))).toHaveLength(31);
    expect(sanitizeSheetName("'abc'")).toBe("abc");
    expect(Array.from(sanitizeSheetName("😀".repeat(40)))).toHaveLength(31);
  });
  it("dedupes sheet names case-insensitively within 31 chars", () => {
    const sheets = Array.from({ length: 11 }, (_, i) => ({
      name: i === 10 ? "X".repeat(40) : "x".repeat(40),
      columns: [{ header: "A" }],
      rows: [],
    }));
    const wb = strFromU8(unzipSync(buildXlsx(sheets))["xl/workbook.xml"]);
    const names = [...wb.matchAll(/name="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(11);
    expect(Math.max(...names.map((n) => n.length))).toBeLessThanOrEqual(31);
  });
  it("caps cell text at Excel's limit", () => {
    const sheet = strFromU8(
      unzipSync(buildXlsx([{ name: "a", columns: [{ header: "A" }], rows: [["y".repeat(40000)]] }]))[
        "xl/worksheets/sheet1.xml"
      ]
    );
    expect(sheet).toContain("y".repeat(MAX_CELL_CHARS) + "</t>");
    expect(sheet).not.toContain("y".repeat(MAX_CELL_CHARS + 1));
  });
});

describe("buildXlsx", () => {
  it("produces a valid package with text and number cells", () => {
    const bytes = buildXlsx([
      { name: "表一", columns: [{ header: "电话" }, { header: "值", format: "decimal1" }], rows: [["13800138000", 81.8], [null, ""]] },
      { name: "表一", columns: [{ header: "A" }], rows: [] },
    ]);
    const files = unzipSync(bytes);
    expect(Object.keys(files).sort()).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/workbook.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
    ]);
    const wb = strFromU8(files["xl/workbook.xml"]);
    expect(wb).toContain(`name="表一"`);
    expect(wb).toContain(`name="表一(2)"`);
    const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
    // 电话按文本保存，不会被 Excel 当作数字
    expect(sheet).toContain(`<c r="A2" t="inlineStr"><is><t xml:space="preserve">13800138000</t></is></c>`);
    expect(sheet).toContain(`<c r="B2" s="2"><v>81.8</v></c>`);
    expect(strFromU8(files["xl/styles.xml"])).toContain(`formatCode="0.0"`);
    expect(sheet).toContain(`<row r="3"></row>`);
  });
});

describe("buildExportSheets", () => {
  it("builds infant and measurement rows", () => {
    const [infants, measurements] = buildExportSheets(
      [infant(), infant({ id: 2, name: "无记录", gestationalDays: 245, gender: "male" })],
      [measurement(), measurement({ id: 2, measureDate: "2025-02-15", cvai: 3.46, remark: "复查" })]
    );
    expect(infants.name).toBe("婴儿档案");
    expect(infants.rows).toHaveLength(2);
    const row1 = Object.fromEntries(infants.columns.map((c, i) => [c.header, infants.rows[0][i]]));
    expect(row1).toMatchObject({
      档案编号: 1,
      性别: "女",
      孕周: "40周",
      早产: "否",
      联系电话: "13800138000",
      "ID/病历号": "110101202410120021",
      测量次数: 2,
    });
    const row2 = Object.fromEntries(infants.columns.map((c, i) => [c.header, infants.rows[1][i]]));
    expect(row2).toMatchObject({ 性别: "男", 孕周: "35周", 早产: "是", 测量次数: 0, 最近测量日期: "" });

    expect(measurements.rows).toHaveLength(2);
    const m1 = Object.fromEntries(measurements.columns.map((c, i) => [c.header, measurements.rows[0][i]]));
    expect(m1).toMatchObject({
      姓名: "测试宝宝",
      测量日期: "2025-04-09",
      实际月龄: "5月26天",
      矫正月龄: "",
      "颅骨指数CR(%)": 81.8,
      CR评估: "轻度长头",
      "斜头指数CVAI(%)": 4.5,
      CVAI评估: "轻度斜头",
      "头围(mm)": 420,
      头围评价: "中",
      建议: "多趴玩；1个月后复查",
      检测人员: "测试医生",
    });
    const m2 = Object.fromEntries(measurements.columns.map((c, i) => [c.header, measurements.rows[1][i]]));
    // 显示 3.5，与评级一致
    expect(m2).toMatchObject({ "斜头指数CVAI(%)": 3.5, CVAI评估: "轻度斜头", 备注: "复查" });
  });

  it("marks corrected age only for preterm infants within 24 months", () => {
    const [, sheet] = buildExportSheets(
      [infant({ gestationalDays: 245 })],
      [measurement({ correctedAgeDays: 144 })]
    );
    const row = Object.fromEntries(sheet.columns.map((c, i) => [c.header, sheet.rows[0][i]]));
    expect(row.矫正月龄).toBe("4月22天");
  });

  const HC_COLUMNS = ["头围(mm)", "头围百分位", "头围评价"];

  it("头围测量开启：未测的记录头围相关单元格留空", () => {
    const [, sheet] = buildExportSheets(
      [infant()],
      [measurement(), measurement({ id: 2, measureDate: "2025-05-09", headCircumference: null })]
    );
    const headers = sheet.columns.map((c) => c.header);
    expect(headers).toEqual(expect.arrayContaining(HC_COLUMNS));
    const measured = Object.fromEntries(headers.map((h, i) => [h, sheet.rows[0][i]]));
    expect(measured).toMatchObject({ "头围(mm)": 420, 头围百分位: "P25～P75", 头围评价: "中" });
    const unmeasured = Object.fromEntries(headers.map((h, i) => [h, sheet.rows[1][i]]));
    expect(unmeasured["头围(mm)"]).toBeNull();
    expect(unmeasured.头围百分位).toBe("");
    expect(unmeasured.头围评价).toBe("");
    // 其他列不受影响
    expect(unmeasured).toMatchObject({ "颅骨指数CR(%)": 81.8, CR评估: "轻度长头" });

    // 生成的表格里没有 NaN / 0 之类的占位值
    const xml = strFromU8(unzipSync(buildXlsx([sheet]))["xl/worksheets/sheet1.xml"]);
    expect(xml).not.toContain("NaN");
    const hcCell = `${columnName(headers.indexOf("头围(mm)"))}3`;
    expect(xml).not.toContain(`r="${hcCell}"`);
  });

  it("头围测量关闭：不导出头围相关列，其余列与行对齐", () => {
    const data: [Infant[], Measurement[]] = [
      [infant()],
      [measurement(), measurement({ id: 2, measureDate: "2025-05-09", headCircumference: null, remark: "复查" })],
    ];
    const [, on] = buildExportSheets(...data);
    const [infants, off] = buildExportSheets(...data, { headCircumference: false });
    const headers = off.columns.map((c) => c.header);
    for (const h of HC_COLUMNS) expect(headers).not.toContain(h);
    expect(headers).toEqual(on.columns.map((c) => c.header).filter((h) => !HC_COLUMNS.includes(h)));
    for (const row of off.rows) expect(row).toHaveLength(headers.length);
    const row = Object.fromEntries(headers.map((h, i) => [h, off.rows[1][i]]));
    expect(row).toMatchObject({ 测量日期: "2025-05-09", "斜头指数CVAI(%)": 4.5, CVAI评估: "轻度斜头", 备注: "复查" });
    // 已测的头围数值也不出现在表格中
    expect(off.rows[0]).not.toContain(420);
    // 婴儿档案表不受开关影响
    expect(infants.rows[0]).toContain(2);
  });

  it("default file name", () => {
    expect(defaultExportFileName(new Date(2025, 11, 9))).toBe("头型测量数据_20251209.xlsx");
  });
});
