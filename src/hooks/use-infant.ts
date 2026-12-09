// 婴儿数据 Hooks

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  searchInfants,
  getInfants,
  getInfantById,
  createInfant,
  updateInfant,
  deleteInfant,
  getMeasurementsByInfantId,
  updateCorrectedAges,
} from "@/lib/database";
import type { InfantWriteData } from "@/lib/database/infant";
import { gestationalToTotalDays, calculateCorrectedAgeDays } from "@/lib/calculators";
import type { InfantFormData } from "@/types";
import { measurementKeys } from "./use-measurement";
import { dashboardKeys } from "./use-dashboard";

// 查询键
export const infantKeys = {
  all: ["infants"] as const,
  lists: () => [...infantKeys.all, "list"] as const,
  list: (filters: { keyword?: string }) => [...infantKeys.lists(), filters] as const,
  details: () => [...infantKeys.all, "detail"] as const,
  detail: (id: number) => [...infantKeys.details(), id] as const,
};

function toWriteData(data: InfantFormData): InfantWriteData {
  return {
    name: data.name.trim(),
    gender: data.gender,
    birthDate: data.birthDate,
    gestationalDays: gestationalToTotalDays(data.gestationalWeeks, data.gestationalDays),
    phone: data.phone,
    idNumber: data.idNumber ?? null,
    ethnicity: data.ethnicity ?? null,
    sleepPosition: data.sleepPosition ?? null,
    incubator: data.incubator ?? null,
    deliveryMode: data.deliveryMode ?? null,
  };
}

/**
 * 搜索婴儿
 */
export function useSearchInfants(keyword: string) {
  return useQuery({
    queryKey: infantKeys.list({ keyword }),
    queryFn: () => (keyword.trim() ? searchInfants(keyword.trim()) : getInfants()),
    staleTime: 1000 * 30, // 30秒内不重新请求
  });
}

/**
 * 获取婴儿列表
 */
export function useInfants() {
  return useQuery({
    queryKey: infantKeys.lists(),
    queryFn: () => getInfants(),
    staleTime: 1000 * 60, // 1分钟
  });
}

/**
 * 获取单个婴儿详情
 */
export function useInfant(id: number | null) {
  return useQuery({
    queryKey: infantKeys.detail(id!),
    queryFn: () => getInfantById(id!),
    enabled: id !== null,
  });
}

/**
 * 创建婴儿
 */
export function useCreateInfant() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: InfantFormData) => createInfant(toWriteData(data)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: infantKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

/**
 * 更新婴儿（完整表单）
 * 保存后核对该婴儿所有测量记录的矫正天龄（出生日期或孕周变化时会更新）
 */
export function useUpdateInfant() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: InfantFormData }) => {
      const writeData = toWriteData(data);
      await updateInfant(id, writeData);

      // 每次保存都按当前出生日期/孕周核对矫正天龄，只写入有变化的记录。
      // 不依赖「保存前后是否变化」判断，这样即使上次重算失败，再次保存也能补上。
      {
        const measurements = await getMeasurementsByInfantId(id);
        const updates = measurements
          .map((m) => ({
            id: m.id,
            correctedAgeDays: calculateCorrectedAgeDays(
              writeData.birthDate,
              writeData.gestationalDays,
              m.measureDate
            ),
            previous: m.correctedAgeDays,
          }))
          .filter((u) => u.correctedAgeDays !== u.previous);
        await updateCorrectedAges(updates);
      }
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: infantKeys.lists() });
      queryClient.invalidateQueries({ queryKey: infantKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: measurementKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

/**
 * 删除婴儿
 */
export function useDeleteInfant() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deleteInfant(id),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: infantKeys.detail(id) });
      queryClient.removeQueries({ queryKey: measurementKeys.byInfant(id) });
      queryClient.invalidateQueries({ queryKey: infantKeys.all });
      queryClient.invalidateQueries({ queryKey: measurementKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}
