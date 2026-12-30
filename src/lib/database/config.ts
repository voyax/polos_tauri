// 医院配置数据访问层

import { getDatabase } from "./connection";
import { DEFAULT_REPORT_TITLE, type HospitalConfig } from "@/types";

// 数据库返回的原始格式
interface HospitalConfigRow {
  id: number;
  hospital_name: string;
  report_title: string | null;
  last_examiner: string | null;
  logo_path: string | null;
  head_circumference_enabled: number | null;
  updated_at: string;
}

// 转换为前端格式
function rowToConfig(row: HospitalConfigRow): HospitalConfig {
  return {
    id: row.id,
    hospitalName: row.hospital_name,
    reportTitle: row.report_title?.trim() || DEFAULT_REPORT_TITLE,
    lastExaminer: row.last_examiner ?? undefined,
    logoPath: row.logo_path ?? undefined,
    headCircumferenceEnabled: row.head_circumference_enabled !== 0,
    updatedAt: row.updated_at,
  };
}

/**
 * 获取医院配置
 */
export async function getHospitalConfig(): Promise<HospitalConfig> {
  const db = await getDatabase();

  const rows = await db.select<HospitalConfigRow[]>(
    `SELECT * FROM hospital_config WHERE id = 1`
  );

  if (rows.length === 0) {
    // 返回默认配置
    return {
      id: 1,
      hospitalName: "",
      reportTitle: DEFAULT_REPORT_TITLE,
      headCircumferenceEnabled: true,
      updatedAt: new Date().toISOString(),
    };
  }

  return rowToConfig(rows[0]);
}

/**
 * 更新医院配置
 */
export async function updateHospitalConfig(data: {
  hospitalName?: string;
  reportTitle?: string;
  lastExaminer?: string;
  logoPath?: string | null;
  headCircumferenceEnabled?: boolean;
}): Promise<void> {
  const db = await getDatabase();

  const updates: string[] = [];
  const values: (string | number | null)[] = [];
  let paramIndex = 1;
  const set = (column: string, value: string | number | null) => {
    updates.push(`${column} = $${paramIndex++}`);
    values.push(value);
  };

  if (data.hospitalName !== undefined) set("hospital_name", data.hospitalName);
  if (data.reportTitle !== undefined) set("report_title", data.reportTitle.trim() || DEFAULT_REPORT_TITLE);
  if (data.lastExaminer !== undefined) set("last_examiner", data.lastExaminer.trim() || null);
  if (data.logoPath !== undefined) set("logo_path", data.logoPath);
  if (data.headCircumferenceEnabled !== undefined) {
    set("head_circumference_enabled", data.headCircumferenceEnabled ? 1 : 0);
  }

  if (updates.length === 0) return;

  updates.push(`updated_at = CURRENT_TIMESTAMP`);

  await db.execute(
    `UPDATE hospital_config SET ${updates.join(", ")} WHERE id = 1`,
    values
  );
}
