// 测量记录数据 Hooks

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getMeasurementsByInfantId,
  getMeasurementById,
  createMeasurement,
  updateMeasurement,
  deleteMeasurement,
  updateHospitalConfig,
} from "@/lib/database";
import { calculateHeadIndices, calculateCorrectedAgeDays, validateMeasurementValues } from "@/lib/calculators";
import type { MeasurementFormData, Infant } from "@/types";
import { dashboardKeys } from "./use-dashboard";
import { hospitalConfigKey } from "./use-config";

// 查询键
export const measurementKeys = {
  all: ["measurements"] as const,
  lists: () => [...measurementKeys.all, "list"] as const,
  byInfant: (infantId: number) => [...measurementKeys.lists(), { infantId }] as const,
  details: () => [...measurementKeys.all, "detail"] as const,
  detail: (id: number) => [...measurementKeys.details(), id] as const,
};

/** 表单数据 → 数据库写入数据（统一计算指标和矫正天龄） */
function toWriteData(infant: Infant, data: MeasurementFormData) {
  const problem = validateMeasurementValues(data);
  if (problem) throw new Error(problem);
  const indices = calculateHeadIndices(data);
  return {
    measureDate: data.measureDate,
    length: data.length,
    width: data.width,
    diagonalA: data.diagonalA,
    diagonalB: data.diagonalB,
    // undefined：新建时存为未测，更新时保留数据库中的原值
    headCircumference: data.headCircumference,
    cr: indices.cr,
    cvai: indices.cvai,
    correctedAgeDays: calculateCorrectedAgeDays(
      infant.birthDate,
      infant.gestationalDays,
      data.measureDate
    ),
    suggestions: data.suggestions,
    otherHeadShape: data.otherHeadShape ?? "",
    examiner: data.examiner ?? "",
    remark: data.remark ?? "",
  };
}

/** 记住最近一次使用的检测人员 */
async function rememberExaminer(examiner: string | undefined) {
  if (!examiner || !examiner.trim()) return;
  // 仅用于下次自动填写，失败不影响测量记录的保存（避免提示失败后重复保存）
  try {
    await updateHospitalConfig({ lastExaminer: examiner.trim() });
  } catch (e) {
    console.error("remember examiner failed", e);
  }
}

/**
 * 获取婴儿的测量记录列表
 */
export function useMeasurementsByInfant(infantId: number | null) {
  return useQuery({
    queryKey: measurementKeys.byInfant(infantId!),
    queryFn: () => getMeasurementsByInfantId(infantId!),
    enabled: infantId !== null,
  });
}

/**
 * 获取单个测量记录
 */
export function useMeasurement(id: number | null) {
  return useQuery({
    queryKey: measurementKeys.detail(id!),
    queryFn: () => getMeasurementById(id!),
    enabled: id !== null,
  });
}

/**
 * 创建测量记录
 */
export function useCreateMeasurement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ infant, data }: { infant: Infant; data: MeasurementFormData }) => {
      const id = await createMeasurement({ infantId: infant.id, ...toWriteData(infant, data) });
      await rememberExaminer(data.examiner);
      return id;
    },
    onSuccess: (_, { infant }) => {
      queryClient.invalidateQueries({ queryKey: measurementKeys.byInfant(infant.id) });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      queryClient.invalidateQueries({ queryKey: hospitalConfigKey });
    },
  });
}

/**
 * 更新测量记录（完整表单）
 */
export function useUpdateMeasurement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      infant,
      data,
    }: {
      id: number;
      infant: Infant;
      data: MeasurementFormData;
    }) => {
      await updateMeasurement(id, toWriteData(infant, data));
      await rememberExaminer(data.examiner);
    },
    onSuccess: (_, { id, infant }) => {
      queryClient.invalidateQueries({ queryKey: measurementKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: measurementKeys.byInfant(infant.id) });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      queryClient.invalidateQueries({ queryKey: hospitalConfigKey });
    },
  });
}

/**
 * 删除测量记录
 */
export function useDeleteMeasurement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deleteMeasurement(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: measurementKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}
