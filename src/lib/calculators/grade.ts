// 头型分级判定器 —— 全应用唯一的分级来源（卡片、徽章、图表、报告均使用此处的阈值）
//
// 标准与《小儿头型测量报告》模板「参考值」一致：
//   颅骨指数 CR(%) = W / L × 100
//     < 76 重度长头 | 76～<79 中度长头 | 79～<82 轻度长头 | 82～87 正常（含端点）
//     >87～92 轻度短头 | >92～95 中度短头 | > 95 重度短头
//   斜头指数 CVAI(%) = |D1 − D2| / max(D1, D2) × 100
//     < 3.5 正常 | 3.5～<6.25 轻度斜头 | 6.25～<8.75 中度斜头 | ≥ 8.75 重度斜头
//
// 取舍规则：CR 按显示值（1 位小数）分级，保证报告上显示的数值与分级一致；
// CVAI 阈值含 2 位小数（6.25、8.75），故按 2 位小数分级。

import type { GradeLevel, GradeResult, HeadShapeType, MeasurementGrades, Severity } from "@/types";

// ---- 阈值常量（图表分区、SQL 统计也引用这些常量） ----
export const CR_SEVERE_DOLICHO_MAX = 76; // < 76 重度长头
export const CR_MODERATE_DOLICHO_MAX = 79; // 76～<79 中度长头
export const CR_NORMAL_MIN = 82; // 79～<82 轻度长头；82 起为正常
export const CR_NORMAL_MAX = 87; // ≤ 87 正常
export const CR_MILD_BRACHY_MAX = 92; // >87～92 轻度短头
export const CR_MODERATE_BRACHY_MAX = 95; // >92～95 中度短头；>95 重度短头

export const CVAI_NORMAL_MAX = 3.5; // < 3.5 正常
export const CVAI_MILD_MAX = 6.25; // 3.5～<6.25 轻度
export const CVAI_MODERATE_MAX = 8.75; // 6.25～<8.75 中度；≥ 8.75 重度

/** 分级颜色 */
export const GRADE_COLORS: Record<GradeLevel, string> = {
  1: "#22c55e", // 正常
  2: "#eab308", // 轻度
  3: "#f97316", // 中度
  4: "#ef4444", // 重度
};

export const SEVERITY_NAMES: Record<GradeLevel, Severity> = {
  1: "正常",
  2: "轻度",
  3: "中度",
  4: "重度",
};

const TYPE_SUFFIX: Record<HeadShapeType, string> = {
  normal: "",
  brachycephaly: "短头",
  dolichocephaly: "长头",
  plagiocephaly: "斜头",
};

// 与显示保持一致：使用 toFixed 的结果分级
const round = (value: number, digits: number) => Number(value.toFixed(digits));

function makeResult(level: GradeLevel, type: HeadShapeType): GradeResult {
  const severity = SEVERITY_NAMES[level];
  const t = level === 1 ? "normal" : type;
  return {
    level,
    severity,
    type: t,
    name: level === 1 ? "正常" : `${severity}${TYPE_SUFFIX[t]}`,
    color: GRADE_COLORS[level],
  };
}

/**
 * CR（颅骨指数，%）分级：短头 / 长头
 * @param cr 指数百分比，如 81.8
 */
export function gradeCR(cr: number): GradeResult {
  const v = round(cr, 1);
  if (v < CR_SEVERE_DOLICHO_MAX) return makeResult(4, "dolichocephaly");
  if (v < CR_MODERATE_DOLICHO_MAX) return makeResult(3, "dolichocephaly");
  if (v < CR_NORMAL_MIN) return makeResult(2, "dolichocephaly");
  if (v <= CR_NORMAL_MAX) return makeResult(1, "normal");
  if (v <= CR_MILD_BRACHY_MAX) return makeResult(2, "brachycephaly");
  if (v <= CR_MODERATE_BRACHY_MAX) return makeResult(3, "brachycephaly");
  return makeResult(4, "brachycephaly");
}

/**
 * CVAI（斜头指数，%）分级
 */
export function gradeCVAI(cvai: number): GradeResult {
  const v = round(cvai, 1); // 与显示（1 位小数）一致，避免显示 3.5 却评为正常
  if (v < CVAI_NORMAL_MAX) return makeResult(1, "normal");
  if (v < CVAI_MILD_MAX) return makeResult(2, "plagiocephaly");
  if (v < CVAI_MODERATE_MAX) return makeResult(3, "plagiocephaly");
  return makeResult(4, "plagiocephaly");
}

/**
 * 获取 CR 与 CVAI 的分级结果
 */
export function gradeAll(indices: { cr: number; cvai: number }): MeasurementGrades {
  return {
    cr: gradeCR(indices.cr),
    cvai: gradeCVAI(indices.cvai),
  };
}

/**
 * 获取最严重的分级
 */
export function getWorstGrade(grades: MeasurementGrades): GradeResult {
  return grades.cvai.level > grades.cr.level ? grades.cvai : grades.cr;
}

/** 报告「头型评估」中的可选项（按模板顺序） */
export const CR_ASSESSMENT_OPTIONS: { label: string; match: (g: GradeResult) => boolean }[][] = [
  [
    { label: "正常", match: (g) => g.level === 1 },
    { label: "轻度短头", match: (g) => g.type === "brachycephaly" && g.level === 2 },
    { label: "中度短头", match: (g) => g.type === "brachycephaly" && g.level === 3 },
    { label: "重度短头", match: (g) => g.type === "brachycephaly" && g.level === 4 },
  ],
  [
    { label: "轻度长头", match: (g) => g.type === "dolichocephaly" && g.level === 2 },
    { label: "中度长头", match: (g) => g.type === "dolichocephaly" && g.level === 3 },
    { label: "重度长头", match: (g) => g.type === "dolichocephaly" && g.level === 4 },
  ],
];

export const CVAI_ASSESSMENT_OPTIONS: { label: string; match: (g: GradeResult) => boolean }[] = [
  { label: "正常", match: (g) => g.level === 1 },
  { label: "轻度斜头", match: (g) => g.level === 2 },
  { label: "中度斜头", match: (g) => g.level === 3 },
  { label: "重度斜头", match: (g) => g.level === 4 },
];

/** 报告「参考值」表 */
export const REFERENCE_TABLE: { label: string; values: [string, string, string, string] }[] = [
  { label: "短头指数(%)", values: ["82-87", "87-92", "92-95", ">95"] },
  { label: "长头指数(%)", values: ["82-87", "79-82", "76-79", "<76"] },
  { label: "斜头指数(%)", values: ["<3.5", "3.5-6.25", "6.25-8.75", ">8.75"] },
];
