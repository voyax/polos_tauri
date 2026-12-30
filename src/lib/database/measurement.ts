// 测量记录数据访问层

import { format, startOfWeek } from "date-fns";
import { getDatabase } from "./connection";
import { CR_NORMAL_MIN, CR_NORMAL_MAX, CVAI_NORMAL_MAX } from "@/lib/calculators/grade";
import type { Measurement, ReportSuggestions, SuggestionKey } from "@/types";
import { SUGGESTION_OPTIONS } from "@/types";

// 数据库返回的原始格式
export interface MeasurementRow {
  id: number;
  infant_id: number;
  measure_date: string;
  length: number;
  width: number;
  diagonal_a: number;
  diagonal_b: number;
  head_circumference: number | null;
  cr: number;
  diff: number; // 旧字段，已不再使用
  cvai: number;
  corrected_age_days: number;
  suggestions: string | null;
  other_head_shape: string | null;
  examiner: string | null;
  remark: string | null;
  created_at: string;
  updated_at: string;
}

const SUGGESTION_KEYS = new Set<string>(SUGGESTION_OPTIONS.map((o) => o.key));

/** 解析建议 JSON（容错） */
export function parseSuggestions(raw: string | null | undefined): ReportSuggestions {
  if (!raw) return { items: [] };
  try {
    const parsed = JSON.parse(raw) as Partial<ReportSuggestions>;
    const items = Array.isArray(parsed.items)
      ? (parsed.items.filter((k) => SUGGESTION_KEYS.has(k)) as SuggestionKey[])
      : [];
    return {
      items,
      recheckMonths: typeof parsed.recheckMonths === "number" ? parsed.recheckMonths : undefined,
      otherText: typeof parsed.otherText === "string" ? parsed.otherText : undefined,
    };
  } catch {
    return { items: [] };
  }
}

export function serializeSuggestions(s: ReportSuggestions | undefined): string | null {
  if (!s) return null;
  return JSON.stringify({
    items: s.items,
    recheckMonths: s.recheckMonths ?? null,
    otherText: s.otherText ?? "",
  });
}

// 转换为前端格式
export function rowToMeasurement(row: MeasurementRow): Measurement {
  return {
    id: row.id,
    infantId: row.infant_id,
    measureDate: row.measure_date,
    length: row.length,
    width: row.width,
    diagonalA: row.diagonal_a,
    diagonalB: row.diagonal_b,
    headCircumference: row.head_circumference ?? null,
    cr: row.cr,
    cvai: row.cvai,
    correctedAgeDays: row.corrected_age_days,
    suggestions: parseSuggestions(row.suggestions),
    otherHeadShape: row.other_head_shape ?? undefined,
    examiner: row.examiner ?? undefined,
    remark: row.remark ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** 本地日期 yyyy-MM-dd（避免 toISOString 的 UTC 偏移） */
export function localToday(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export interface MeasurementWriteData {
  measureDate: string;
  length: number;
  width: number;
  diagonalA: number;
  diagonalB: number;
  /** 头围 (mm)。新建时 null / 不传 = 未测；更新时不传 = 保留原值，null = 清空 */
  headCircumference?: number | null;
  cr: number;
  cvai: number;
  correctedAgeDays: number;
  suggestions?: ReportSuggestions;
  otherHeadShape?: string;
  examiner?: string;
  remark?: string;
}

/**
 * 创建测量记录
 */
export async function createMeasurement(
  data: MeasurementWriteData & { infantId: number }
): Promise<number> {
  const db = await getDatabase();

  const result = await db.execute(
    `INSERT INTO measurements (
      infant_id, measure_date, length, width, diagonal_a, diagonal_b,
      head_circumference, cr, diff, cvai, corrected_age_days,
      suggestions, other_head_shape, examiner, remark
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
    [
      data.infantId,
      data.measureDate,
      data.length,
      data.width,
      data.diagonalA,
      data.diagonalB,
      data.headCircumference ?? null,
      data.cr,
      // diff 列为旧版本遗留（NOT NULL），仅保存斜径差原值，不再参与评估
      Math.abs(data.diagonalA - data.diagonalB),
      data.cvai,
      data.correctedAgeDays,
      serializeSuggestions(data.suggestions),
      data.otherHeadShape || null,
      data.examiner || null,
      data.remark || null,
    ]
  );

  return result.lastInsertId as number;
}

/**
 * 根据 ID 获取测量记录
 */
export async function getMeasurementById(id: number): Promise<Measurement | null> {
  const db = await getDatabase();

  const rows = await db.select<MeasurementRow[]>(
    `SELECT * FROM measurements WHERE id = $1`,
    [id]
  );

  return rows.length > 0 ? rowToMeasurement(rows[0]) : null;
}

/**
 * 获取婴儿的所有测量记录（按测量日期降序）
 */
export async function getMeasurementsByInfantId(infantId: number): Promise<Measurement[]> {
  const db = await getDatabase();

  const rows = await db.select<MeasurementRow[]>(
    `SELECT * FROM measurements
     WHERE infant_id = $1
     ORDER BY measure_date DESC, created_at DESC, id DESC`,
    [infantId]
  );

  return rows.map(rowToMeasurement);
}

/**
 * 获取今日测量记录
 */
export async function getTodayMeasurements(): Promise<Measurement[]> {
  const db = await getDatabase();

  const rows = await db.select<MeasurementRow[]>(
    `SELECT * FROM measurements
     WHERE date(measure_date) = $1
     ORDER BY created_at DESC`,
    [localToday()]
  );

  return rows.map(rowToMeasurement);
}

/**
 * 更新测量记录
 */
export async function updateMeasurement(
  id: number,
  data: Partial<MeasurementWriteData>
): Promise<void> {
  const db = await getDatabase();

  const updates: string[] = [];
  const values: (string | number | null)[] = [];
  let paramIndex = 1;
  const set = (column: string, value: string | number | null) => {
    updates.push(`${column} = $${paramIndex++}`);
    values.push(value);
  };

  if (data.measureDate !== undefined) set("measure_date", data.measureDate);
  if (data.length !== undefined) set("length", data.length);
  if (data.width !== undefined) set("width", data.width);
  if (data.diagonalA !== undefined) set("diagonal_a", data.diagonalA);
  if (data.diagonalB !== undefined) set("diagonal_b", data.diagonalB);
  if (data.diagonalA !== undefined && data.diagonalB !== undefined) {
    set("diff", Math.abs(data.diagonalA - data.diagonalB));
  }
  if (data.headCircumference !== undefined) set("head_circumference", data.headCircumference);
  if (data.cr !== undefined) set("cr", data.cr);
  if (data.cvai !== undefined) set("cvai", data.cvai);
  if (data.correctedAgeDays !== undefined) set("corrected_age_days", data.correctedAgeDays);
  if (data.suggestions !== undefined) set("suggestions", serializeSuggestions(data.suggestions));
  if (data.otherHeadShape !== undefined) set("other_head_shape", data.otherHeadShape || null);
  if (data.examiner !== undefined) set("examiner", data.examiner || null);
  if (data.remark !== undefined) set("remark", data.remark || null);

  if (updates.length === 0) return;

  updates.push(`updated_at = CURRENT_TIMESTAMP`);
  values.push(id);

  await db.execute(
    `UPDATE measurements SET ${updates.join(", ")} WHERE id = $${paramIndex}`,
    values
  );
}

/**
 * 批量更新矫正天龄（婴儿出生日期或孕周修改后调用）
 */
export async function updateCorrectedAges(
  updates: { id: number; correctedAgeDays: number }[]
): Promise<void> {
  const db = await getDatabase();
  for (const u of updates) {
    await db.execute(
      `UPDATE measurements SET corrected_age_days = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [u.correctedAgeDays, u.id]
    );
  }
}

/**
 * 删除测量记录
 */
export async function deleteMeasurement(id: number): Promise<void> {
  const db = await getDatabase();
  await db.execute(`DELETE FROM measurements WHERE id = $1`, [id]);
}

/**
 * 统计查询：今日测量数
 */
export async function getTodayMeasurementCount(): Promise<number> {
  const db = await getDatabase();

  const rows = await db.select<{ count: number }[]>(
    `SELECT COUNT(*) as count FROM measurements WHERE date(measure_date) = $1`,
    [localToday()]
  );

  return rows[0].count;
}

/**
 * 统计查询：本周测量数（周一为一周开始）
 */
export async function getWeekMeasurementCount(): Promise<number> {
  const db = await getDatabase();
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");

  const rows = await db.select<{ count: number }[]>(
    `SELECT COUNT(*) as count FROM measurements WHERE date(measure_date) >= $1`,
    [weekStart]
  );

  return rows[0].count;
}

/**
 * 统计查询：需关注的宝宝数（最近一次测量 CR 或 CVAI 异常）及已测量宝宝总数
 * 阈值与 grade.ts 一致：CR、CVAI 均取 1 位小数；CR 不在 82～87 之间，或 CVAI ≥ 3.5。
 * 每个婴儿只取一条最近记录（同一天多条时取最后录入的）
 */
export async function getAbnormalSummary(): Promise<{ abnormal: number; measured: number }> {
  const db = await getDatabase();

  const rows = await db.select<{ is_abnormal: number }[]>(
    `SELECT
      CASE
        WHEN ROUND(m.cr, 1) < ${CR_NORMAL_MIN} OR ROUND(m.cr, 1) > ${CR_NORMAL_MAX}
             OR ROUND(m.cvai, 1) >= ${CVAI_NORMAL_MAX}
        THEN 1 ELSE 0
      END as is_abnormal
     FROM measurements m
     WHERE m.id = (
       SELECT m2.id FROM measurements m2
       WHERE m2.infant_id = m.infant_id
       ORDER BY m2.measure_date DESC, m2.id DESC
       LIMIT 1
     )`
  );

  return { abnormal: rows.filter((r) => r.is_abnormal === 1).length, measured: rows.length };
}

/**
 * 获取全部测量记录（数据导出用，按婴儿、测量日期升序）
 */
export async function getAllMeasurements(): Promise<Measurement[]> {
  const db = await getDatabase();
  const rows = await db.select<MeasurementRow[]>(
    `SELECT * FROM measurements ORDER BY infant_id ASC, measure_date ASC, id ASC`
  );
  return rows.map(rowToMeasurement);
}
