// 头型指标计算器

import type { HeadIndices } from "@/types";

export interface HeadMeasurement {
  length: number;    // 最大前后径 L (mm)
  width: number;     // 最大横径 W (mm)
  diagonalA: number; // 左眉右枕径 D1 (mm)
  diagonalB: number; // 右眉左枕径 D2 (mm)
}

/**
 * 计算头型指标（保存完整精度，显示/分级时再取舍）
 *   CR(%)   = W / L × 100
 *   CVAI(%) = |D1 − D2| / max(D1, D2) × 100
 */
export function calculateHeadIndices(measurement: HeadMeasurement): HeadIndices {
  const { length, width, diagonalA, diagonalB } = measurement;

  const cr = (width / length) * 100;
  const maxDiagonal = Math.max(diagonalA, diagonalB);
  const cvai = (Math.abs(diagonalA - diagonalB) / maxDiagonal) * 100;

  return { cr, cvai };
}

/**
 * 格式化 CR 显示（指数百分比，1 位小数，如 "81.8"）
 */
export function formatCR(cr: number): string {
  return cr.toFixed(1);
}

/**
 * 格式化 CVAI 显示（1 位小数，如 "4.5"）
 */
export function formatCVAI(cvai: number): string {
  return cvai.toFixed(1);
}

/**
 * 格式化 mm 测量值（1 位小数）
 */
export function formatMM(value: number): string {
  return value.toFixed(1);
}
