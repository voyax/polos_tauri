// 测量记录类型定义

/** 报告建议选项（顺序即报告中的显示顺序） */
export const SUGGESTION_OPTIONS = [
  { key: "tummy_time", label: "多趴玩" },
  { key: "supine", label: "多仰睡" },
  { key: "left_side", label: "多左侧睡" },
  { key: "right_side", label: "多右侧睡" },
  { key: "left_back", label: "多左后侧睡" },
  { key: "right_back", label: "多右后侧睡" },
  { key: "recheck", label: "个月后复查" },
  { key: "scan_3d", label: "3D头型测量" },
  { key: "orthotic", label: "矫正治疗" },
  { key: "neurosurgery", label: "神经外科就诊" },
  { key: "other", label: "其他" },
] as const;

export type SuggestionKey = (typeof SUGGESTION_OPTIONS)[number]["key"];

export interface ReportSuggestions {
  items: SuggestionKey[];
  /** N个月后复查 */
  recheckMonths?: number;
  /** 其他（文本） */
  otherText?: string;
}

export const EMPTY_SUGGESTIONS: ReportSuggestions = { items: [] };

/** 建议 → 文本列表（按选项顺序） */
export function suggestionLabels(s: ReportSuggestions): string[] {
  return SUGGESTION_OPTIONS.filter((o) => s.items.includes(o.key)).map((o) => {
    if (o.key === "recheck") return s.recheckMonths ? `${s.recheckMonths}个月后复查` : "N个月后复查";
    if (o.key === "other") return s.otherText ? `其他：${s.otherText}` : "其他";
    return o.label;
  });
}

export interface Measurement {
  id: number;
  infantId: number;
  measureDate: string; // yyyy-MM-dd

  // 原始测量值
  length: number;      // 最大前后径 L (mm)
  width: number;       // 最大横径 W (mm)
  diagonalA: number;   // 左眉右枕径 D1 (mm)
  diagonalB: number;   // 右眉左枕径 D2 (mm)
  headCircumference: number | null; // 头围 (mm)；未测为 null（关闭「头围测量」后新建的记录）

  // 计算值
  cr: number;          // 颅骨指数 CR (%) = W / L × 100
  cvai: number;        // 斜头指数 CVAI (%) = |D1 - D2| / max(D1, D2) × 100
  correctedAgeDays: number; // 用于生长评估的天龄（早产儿为矫正天龄）

  // 报告字段
  suggestions: ReportSuggestions;
  otherHeadShape?: string; // 其他头型
  examiner?: string;       // 检测人员

  remark?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MeasurementFormData {
  measureDate: string;
  length: number;
  width: number;
  diagonalA: number;
  diagonalB: number;
  /** 头围 (mm)。null：未测；undefined：不改动已保存的值（关闭「头围测量」时编辑旧记录） */
  headCircumference?: number | null;
  remark?: string;
  suggestions: ReportSuggestions;
  otherHeadShape?: string;
  examiner?: string;
}

// 带婴儿信息的测量记录（用于列表展示）
export interface MeasurementWithInfant extends Measurement {
  infantName: string;
  infantPhone: string;
}

// 头型指标
export interface HeadIndices {
  cr: number;
  cvai: number;
}

// 分级结果
/** 1 正常 · 2 轻度 · 3 中度 · 4 重度 */
export type GradeLevel = 1 | 2 | 3 | 4;
export type Severity = "正常" | "轻度" | "中度" | "重度";
/** 头型方向：CR 分为短头/长头，CVAI 为斜头 */
export type HeadShapeType = "normal" | "brachycephaly" | "dolichocephaly" | "plagiocephaly";

export interface GradeResult {
  level: GradeLevel;
  severity: Severity;
  type: HeadShapeType;
  /** 完整名称，如 "轻度长头"、"正常" */
  name: string;
  color: string;
}

export interface MeasurementGrades {
  cr: GradeResult;
  cvai: GradeResult;
}
