// 数据导出：婴儿档案 + 测量记录 → Excel（.xlsx）
// 表格内容（buildExportSheets）为纯函数，便于测试；读写数据库/文件在 exportAllData 中。
// 头围：关闭「头围测量」时不导出头围相关的三列；开启时未测的记录对应单元格留空。

import { format } from "date-fns";
import {
  calculateActualAgeDays,
  formatAgeDays,
  formatGestationalAge,
  gradeAll,
  headCircumferenceBand,
  isPreterm,
  shouldUseCorrectedAge,
} from "@/lib/calculators";
import { parseDbDate } from "@/lib/utils";
import { GENDER_LABELS, suggestionLabels, type Infant, type Measurement } from "@/types";
import { buildXlsx, type CellValue, type SheetData } from "./xlsx";

/** 头围相关的列（关闭「头围测量」时不导出） */
const HC_HEADERS = new Set(["头围(mm)", "头围百分位", "头围评价"]);

export interface ExportOptions {
  /** 是否导出头围相关列（头围、头围百分位、头围评价）；默认导出 */
  headCircumference?: boolean;
}

/** 1 位小数的数值（Excel 中仍是数字，可排序、计算） */
const num1 = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toFixed(1));

/** 数据库时间（UTC）→ 本地时间 yyyy-MM-dd HH:mm */
function localDateTime(value: string | undefined): string {
  if (!value) return "";
  const d = parseDbDate(value);
  return Number.isNaN(d.getTime()) ? value : format(d, "yyyy-MM-dd HH:mm");
}

export function buildExportSheets(
  infants: Infant[],
  measurements: Measurement[],
  options: ExportOptions = {}
): SheetData[] {
  const withHC = options.headCircumference !== false;
  const byInfant = new Map<number, Measurement[]>();
  for (const m of measurements) {
    const list = byInfant.get(m.infantId) ?? [];
    list.push(m);
    byInfant.set(m.infantId, list);
  }
  const infantById = new Map(infants.map((i) => [i.id, i]));

  const infantSheet: SheetData = {
    name: "婴儿档案",
    columns: [
      { header: "档案编号", width: 10 },
      { header: "姓名", width: 12 },
      { header: "性别", width: 6 },
      { header: "出生日期", width: 12 },
      { header: "孕周", width: 9 },
      { header: "早产", width: 6 },
      { header: "联系电话", width: 14 },
      { header: "ID/病历号", width: 16 },
      { header: "民族", width: 8 },
      { header: "较多睡姿", width: 10 },
      { header: "是否睡过保温箱", width: 14 },
      { header: "产式", width: 8 },
      { header: "测量次数", width: 9 },
      { header: "首次测量日期", width: 13 },
      { header: "最近测量日期", width: 13 },
      { header: "建档时间", width: 17 },
    ],
    rows: infants.map((i): CellValue[] => {
      const list = byInfant.get(i.id) ?? [];
      return [
        i.id,
        i.name,
        GENDER_LABELS[i.gender] ?? i.gender,
        i.birthDate,
        formatGestationalAge(i.gestationalDays),
        isPreterm(i.gestationalDays) ? "是" : "否",
        i.phone,
        i.idNumber ?? "",
        i.ethnicity ?? "",
        i.sleepPosition ?? "",
        i.incubator ?? "",
        i.deliveryMode ?? "",
        list.length,
        list[0]?.measureDate ?? "",
        list[list.length - 1]?.measureDate ?? "",
        localDateTime(i.createdAt),
      ];
    }),
  };

  const measurementSheet: SheetData = {
    name: "测量记录",
    columns: [
      { header: "档案编号", width: 10 },
      { header: "姓名", width: 12 },
      { header: "性别", width: 6 },
      { header: "联系电话", width: 14 },
      { header: "ID/病历号", width: 16 },
      { header: "测量日期", width: 12 },
      { header: "实际月龄", width: 10 },
      { header: "矫正月龄", width: 10 },
      { header: "最大横径W(mm)", width: 14, format: "decimal1" },
      { header: "最大前后径L(mm)", width: 15, format: "decimal1" },
      { header: "左眉右枕径D1(mm)", width: 16, format: "decimal1" },
      { header: "右眉左枕径D2(mm)", width: 16, format: "decimal1" },
      { header: "头围(mm)", width: 10, format: "decimal1" },
      { header: "颅骨指数CR(%)", width: 13, format: "decimal1" },
      { header: "CR评估", width: 10 },
      { header: "斜头指数CVAI(%)", width: 15, format: "decimal1" },
      { header: "CVAI评估", width: 10 },
      { header: "头围百分位", width: 11 },
      { header: "头围评价", width: 9 },
      { header: "其他头型", width: 12 },
      { header: "建议", width: 30 },
      { header: "检测人员", width: 10 },
      { header: "备注", width: 24 },
      { header: "录入时间", width: 17 },
    ],
    rows: measurements.map((m): CellValue[] => {
      const infant = infantById.get(m.infantId);
      const grades = gradeAll(m);
      const corrected = infant
        ? shouldUseCorrectedAge(infant.birthDate, infant.gestationalDays, m.measureDate)
        : false;
      const actualDays = infant ? calculateActualAgeDays(infant.birthDate, m.measureDate) : null;
      // 未测头围：头围、百分位、评价三格均留空
      const band = infant ? headCircumferenceBand(m.headCircumference, m.correctedAgeDays, infant.gender) : null;
      return [
        m.infantId,
        infant?.name ?? "",
        infant ? (GENDER_LABELS[infant.gender] ?? infant.gender) : "",
        infant?.phone ?? "",
        infant?.idNumber ?? "",
        m.measureDate,
        actualDays === null ? "" : formatAgeDays(actualDays),
        corrected ? formatAgeDays(m.correctedAgeDays) : "",
        num1(m.width),
        num1(m.length),
        num1(m.diagonalA),
        num1(m.diagonalB),
        num1(m.headCircumference),
        num1(m.cr),
        grades.cr.name,
        num1(m.cvai),
        grades.cvai.name,
        band?.range ?? "",
        band?.level ?? "",
        m.otherHeadShape ?? "",
        suggestionLabels(m.suggestions).join("；"),
        m.examiner ?? "",
        m.remark ?? "",
        localDateTime(m.createdAt),
      ];
    }),
  };

  if (!withHC) {
    const keep = measurementSheet.columns.map((c) => !HC_HEADERS.has(c.header));
    measurementSheet.columns = measurementSheet.columns.filter((_, i) => keep[i]);
    measurementSheet.rows = measurementSheet.rows.map((row) => row.filter((_, i) => keep[i]));
  }

  return [infantSheet, measurementSheet];
}

/** 默认文件名：头型测量数据_20251209.xlsx */
export function defaultExportFileName(now = new Date()): string {
  return `头型测量数据_${format(now, "yyyyMMdd")}.xlsx`;
}

export function buildExportFile(
  infants: Infant[],
  measurements: Measurement[],
  options: ExportOptions = {}
): Uint8Array {
  return buildXlsx(buildExportSheets(infants, measurements, options));
}

export type ExportResult =
  | { status: "saved"; path: string; infants: number; measurements: number }
  | { status: "cancelled" };

/**
 * 导出全部数据：读取数据库 → 生成 .xlsx → 选择保存位置并写入。
 * 桌面端用系统「另存为」对话框；浏览器环境（开发预览）直接下载。
 */
export async function exportAllData(): Promise<ExportResult> {
  const { getAllInfants, getAllMeasurements, getHospitalConfig } = await import("@/lib/database");
  const { headCircumferenceEnabled } = await getHospitalConfig();
  // 先读测量记录再读档案，并只导出档案中存在的婴儿的记录，避免导出过程中新增/删除数据导致两张表对不上
  const allMeasurements = await getAllMeasurements();
  const infants = await getAllInfants();
  const ids = new Set(infants.map((i) => i.id));
  const measurements = allMeasurements.filter((m) => ids.has(m.infantId));
  const bytes = buildExportFile(infants, measurements, { headCircumference: headCircumferenceEnabled });
  const fileName = defaultExportFileName();
  const counts = { infants: infants.length, measurements: measurements.length };

  if ("__TAURI_INTERNALS__" in window) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    const ask = (defaultPath: string) =>
      save({
        title: "导出数据",
        defaultPath,
        filters: [{ name: "Excel 工作簿", extensions: ["xlsx"] }],
      });
    // 只能写入对话框返回的路径本身（对话框只把这个路径加入文件读写许可范围），不能自行补扩展名。
    // Windows / macOS 的对话框会按过滤器补上 .xlsx；若仍没有扩展名，带上 .xlsx 再让用户确认一次。
    let picked = await ask(fileName);
    if (picked && !/\.xlsx$/i.test(picked)) picked = await ask(`${picked}.xlsx`);
    if (!picked) return { status: "cancelled" };
    if (!/\.xlsx$/i.test(picked)) throw new Error("文件名需要以 .xlsx 结尾");
    await writeFile(picked, bytes);
    return { status: "saved", path: picked, ...counts };
  }

  const blob = new Blob([bytes as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { status: "saved", path: fileName, ...counts };
}
