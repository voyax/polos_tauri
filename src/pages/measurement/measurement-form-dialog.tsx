// 测量记录表单（新建 / 编辑共用）
// 径线与头围单位均为 mm（1 位小数）

import { useEscapeKey } from "@/hooks/use-escape-key";
import { useEffect, useMemo, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, parseISO } from "date-fns";
import { X, AlertCircle } from "lucide-react";
import { Button, Card, Input, DatePicker } from "@/components/ui";
import {
  useCreateMeasurement,
  useUpdateMeasurement,
  useMeasurement,
  useHospitalConfig,
} from "@/hooks";
import {
  calculateHeadIndices,
  calculateCorrectedAgeDays,
  shouldUseCorrectedAge,
  gradeAll,
  formatAgeDays,
  formatCR,
  formatCVAI,
} from "@/lib/calculators";
import { GradeBadge } from "@/components/common";
import { SUGGESTION_OPTIONS, type Infant, type MeasurementFormData, type SuggestionKey } from "@/types";

// 合理范围（用于输入校验）
export const LENGTH_RANGE_MM = { min: 80, max: 250 };
export const HC_RANGE_MM = { min: 250, max: 600 };

// 数值输入以字符串保存在表单中，便于按尺规读数格式显示一位小数（如 157.0）
const numberField = (label: string, range: { min: number; max: number }, unit: string) =>
  z
    .string()
    .trim()
    .min(1, `请输入${label}`)
    .refine((v) => Number.isFinite(Number(v)), "请输入数字")
    .refine(
      (v) => Number(v) >= range.min && Number(v) <= range.max,
      `${label}应在 ${range.min}～${range.max} ${unit} 之间`
    );
const lengthField = (label: string) => numberField(label, LENGTH_RANGE_MM, "mm");

/** 表单字符串 → 数值（非法时为 NaN） */
const num = (v: string | undefined) => (v === undefined || v.trim() === "" ? NaN : Number(v));
/** 数值 → 一位小数字符串 */
const fixed1 = (v: number) => v.toFixed(1);

function buildSchema(birthDate: string) {
  return z
    .object({
      measureDate: z.string().min(1, "请选择测量日期"),
      width: lengthField("最大横径W"),
      length: lengthField("最大前后径L"),
      diagonalA: lengthField("左眉右枕径D1"),
      diagonalB: lengthField("右眉左枕径D2"),
      headCircumference: numberField("头围", HC_RANGE_MM, "mm"),
      suggestionItems: z.array(z.string()),
      // 仅在勾选「N个月后复查」时校验（取消勾选后残留的值不应阻止保存）
      recheckMonths: z.number().optional(),
      suggestionOther: z.string().optional(),
      otherHeadShape: z.string().optional(),
      examiner: z.string().optional(),
      remark: z.string().optional(),
    })
    .superRefine((v, ctx) => {
      if (num(v.width) > num(v.length)) {
        ctx.addIssue({ code: "custom", path: ["width"], message: "最大横径W 不应大于最大前后径L" });
      }
      const birth = birthDate.slice(0, 10);
      const today = format(new Date(), "yyyy-MM-dd");
      if (v.measureDate && v.measureDate < birth) {
        ctx.addIssue({ code: "custom", path: ["measureDate"], message: "测量日期不能早于出生日期" });
      }
      if (v.measureDate && v.measureDate > today) {
        ctx.addIssue({ code: "custom", path: ["measureDate"], message: "测量日期不能晚于今天" });
      }
      if (v.suggestionItems.includes("recheck")) {
        const n = v.recheckMonths;
        if (n === undefined || Number.isNaN(n)) {
          ctx.addIssue({ code: "custom", path: ["recheckMonths"], message: "请填写复查月数" });
        } else if (!Number.isInteger(n) || n < 1 || n > 36) {
          ctx.addIssue({ code: "custom", path: ["recheckMonths"], message: "请输入 1～36 的整数" });
        }
      }
    });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

const round1 = (v: number) => Math.round(v * 10) / 10;

const emptyValues = (examiner = ""): FormValues => ({
  measureDate: format(new Date(), "yyyy-MM-dd"),
  width: "",
  length: "",
  diagonalA: "",
  diagonalB: "",
  headCircumference: "",
  suggestionItems: [],
  recheckMonths: undefined,
  suggestionOther: "",
  otherHeadShape: "",
  examiner,
  remark: "",
});

function toFormData(v: FormValues): MeasurementFormData {
  const items = v.suggestionItems as SuggestionKey[];
  return {
    measureDate: v.measureDate,
    width: round1(num(v.width)),
    length: round1(num(v.length)),
    diagonalA: round1(num(v.diagonalA)),
    diagonalB: round1(num(v.diagonalB)),
    headCircumference: round1(num(v.headCircumference)),
    suggestions: {
      items,
      recheckMonths: items.includes("recheck") ? v.recheckMonths : undefined,
      otherText: items.includes("other") ? v.suggestionOther?.trim() : undefined,
    },
    otherHeadShape: v.otherHeadShape?.trim() ?? "",
    examiner: v.examiner?.trim() ?? "",
    remark: v.remark ?? "",
  };
}

const optionalNumber = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : Number(v));

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  infant: Infant;
  /** 传入则为编辑模式 */
  measurementId?: number;
  onSuccess?: () => void;
}

export function MeasurementFormDialog({ open, onOpenChange, infant, measurementId, onSuccess }: Props) {
  const isEdit = measurementId !== undefined;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: measurement } = useMeasurement(isEdit ? measurementId : null);
  const { data: config } = useHospitalConfig();
  const createMutation = useCreateMeasurement();
  const updateMutation = useUpdateMeasurement();

  const schema = useMemo(() => buildSchema(infant.birthDate), [infant.birthDate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    reset,
    control,
    setValue,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues(),
  });

  // 新建：打开时重置，并带出上次的检测人员
  useEffect(() => {
    if (open && !isEdit) {
      reset(emptyValues(config?.lastExaminer ?? ""));
      setError(null);
    }
  }, [open, isEdit, config?.lastExaminer, reset]);

  // 编辑：加载数据
  useEffect(() => {
    if (open && isEdit && measurement) {
      reset({
        measureDate: measurement.measureDate.slice(0, 10),
        width: fixed1(measurement.width),
        length: fixed1(measurement.length),
        diagonalA: fixed1(measurement.diagonalA),
        diagonalB: fixed1(measurement.diagonalB),
        headCircumference: fixed1(measurement.headCircumference),
        suggestionItems: measurement.suggestions.items,
        recheckMonths: measurement.suggestions.recheckMonths,
        suggestionOther: measurement.suggestions.otherText ?? "",
        otherHeadShape: measurement.otherHeadShape ?? "",
        examiner: measurement.examiner ?? "",
        remark: measurement.remark ?? "",
      });
      setError(null);
    }
  }, [open, isEdit, measurement, config?.lastExaminer, reset]);

  const values = watch();
  const selectedSuggestions = values.suggestionItems ?? [];

  // 实时计算指标
  const preview = useMemo(() => {
    const { measureDate } = values;
    const [length, width, diagonalA, diagonalB] = [values.length, values.width, values.diagonalA, values.diagonalB].map(num);
    if (![length, width, diagonalA, diagonalB].every((v) => Number.isFinite(v) && v > 0)) {
      return null;
    }
    const indices = calculateHeadIndices({ length, width, diagonalA, diagonalB });
    const ageDays = measureDate
      ? calculateCorrectedAgeDays(infant.birthDate, infant.gestationalDays, measureDate)
      : 0;
    const corrected = measureDate
      ? shouldUseCorrectedAge(infant.birthDate, infant.gestationalDays, measureDate)
      : false;
    return { ...indices, ageDays, corrected, grades: gradeAll(indices) };
  }, [values, infant]);

  const onSubmit = async (v: FormValues) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const data = toFormData(v);
      if (isEdit) {
        await updateMutation.mutateAsync({ id: measurementId, infant, data });
      } else {
        await createMutation.mutateAsync({ infant, data });
      }
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      console.error("保存失败:", err);
      setError(err instanceof Error ? err.message : String(err) || "保存失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 失焦时把合法数值规整为一位小数（与尺规读数一致）
  const formatOnBlur =
    (name: "width" | "length" | "diagonalA" | "diagonalB" | "headCircumference") =>
    (e: React.FocusEvent<HTMLInputElement>) => {
      const v = num(e.target.value);
      if (Number.isFinite(v)) setValue(name, fixed1(round1(v)), { shouldValidate: true });
    };

  useEscapeKey(open, () => onOpenChange(false));

  if (!open) return null;

  const mmField = (
    name: "width" | "length" | "diagonalA" | "diagonalB",
    label: string,
    placeholder: string
  ) => (
    <div>
      <label className="text-sm text-slate-600 mb-1 block">{label}</label>
      <div className="relative">
        <Input
          type="number"
          step="0.1"
          inputMode="decimal"
          {...register(name, { onBlur: formatOnBlur(name) })}
          placeholder={placeholder}
          className={`pr-10 ${errors[name] ? "border-red-500" : ""}`}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">mm</span>
      </div>
      {errors[name] && <p className="text-xs text-red-500 mt-1">{errors[name]?.message}</p>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={() => onOpenChange(false)} />

      <Card className="relative w-[600px] max-h-[92vh] flex flex-col overflow-hidden">
        <button
          type="button"
          className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 z-10"
          onClick={() => onOpenChange(false)}
        >
          <X className="w-5 h-5" />
        </button>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col min-h-0 flex-1">
          <div className="p-6 overflow-y-auto flex-1">
            <h2 className="text-lg font-semibold mb-4">
              {isEdit ? "编辑测量记录" : "新建测量记录"}
            </h2>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-600">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            {/* 婴儿信息 */}
            <div className="flex items-center gap-3 p-3 bg-indigo-50 rounded-lg mb-5 border border-indigo-100">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium ${
                  infant.gender === "male" ? "bg-blue-100 text-blue-600" : "bg-pink-100 text-pink-600"
                }`}
              >
                {infant.name[0]}
              </div>
              <div>
                <p className="font-medium text-slate-900">{infant.name}</p>
                <p className="text-xs text-slate-500">
                  {infant.gender === "male" ? "男" : "女"} · 出生 {format(parseISO(infant.birthDate.slice(0, 10)), "yyyy-MM-dd")}
                  {infant.phone ? ` · ${infant.phone}` : ""}
                </p>
              </div>
            </div>

            {/* 测量数据 */}
            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 mb-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium text-slate-500">测量数据</p>
                <p className="text-xs text-slate-400">单位 mm，保留 1 位小数</p>
              </div>

              <div className="mb-4">
                <label className="text-sm text-slate-600 mb-1 block">测量日期</label>
                <Controller
                  name="measureDate"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="选择测量日期"
                      error={!!errors.measureDate}
                      maxDate={new Date()}
                      minDate={parseISO(infant.birthDate.slice(0, 10))}
                    />
                  )}
                />
                {errors.measureDate && (
                  <p className="text-xs text-red-500 mt-1">{errors.measureDate.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {mmField("width", "最大横径W", "例如: 128.5")}
                {mmField("length", "最大前后径L", "例如: 157.0")}
                {mmField("diagonalA", "左眉右枕径D1", "例如: 157.0")}
                {mmField("diagonalB", "右眉左枕径D2", "例如: 149.9")}

                <div>
                  <label className="text-sm text-slate-600 mb-1 block">头围</label>
                  <div className="relative">
                    <Input
                      type="number"
                      step="0.1"
                      inputMode="decimal"
                      {...register("headCircumference", { onBlur: formatOnBlur("headCircumference") })}
                      placeholder="例如: 420.0"
                      className={`pr-10 ${errors.headCircumference ? "border-red-500" : ""}`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">mm</span>
                  </div>
                  {errors.headCircumference && (
                    <p className="text-xs text-red-500 mt-1">{errors.headCircumference.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* 计算结果预览 */}
            {preview && (
              <div className="mb-5 pt-4 border-t border-slate-200">
                <p className="text-xs text-slate-400 tracking-wider mb-3">计算结果</p>
                <div className="grid grid-cols-3 gap-6">
                  <div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                        {formatCR(preview.cr)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-slate-500">颅骨指数 CR(%)</span>
                    </div>
                    <GradeBadge grade={preview.grades.cr} className="mt-1" />
                  </div>
                  <div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                        {formatCVAI(preview.cvai)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-slate-500">斜头指数 CVAI(%)</span>
                    </div>
                    <GradeBadge grade={preview.grades.cvai} className="mt-1" />
                  </div>
                  <div>
                    <div className="text-2xl font-semibold text-slate-900">{formatAgeDays(preview.ageDays)}</div>
                    <div className="text-xs text-slate-500 mt-1">{preview.corrected ? "矫正月龄" : "月龄"}</div>
                  </div>
                </div>
              </div>
            )}

            {/* 报告信息 */}
            <div className="p-4 rounded-lg border border-slate-200 mb-4 space-y-4">
              <p className="text-xs font-medium text-slate-500">报告信息</p>

              <div>
                <label className="text-sm text-slate-600 mb-2 block">建议</label>
                <div className="grid grid-cols-3 gap-x-3 gap-y-2">
                  {SUGGESTION_OPTIONS.map((opt) => (
                    <label key={opt.key} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        value={opt.key}
                        {...register("suggestionItems")}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      {opt.key === "recheck" ? "N个月后复查" : opt.label}
                    </label>
                  ))}
                </div>
                {selectedSuggestions.includes("recheck") && (
                  <div className="flex items-center gap-2 mt-3">
                    <Input
                      type="number"
                      min={1}
                      max={36}
                      step={1}
                      className={`w-20 ${errors.recheckMonths ? "border-red-500" : ""}`}
                      {...register("recheckMonths", { setValueAs: optionalNumber })}
                    />
                    <span className="text-sm text-slate-600">个月后复查</span>
                    {errors.recheckMonths && (
                      <span className="text-xs text-red-500">{errors.recheckMonths.message}</span>
                    )}
                  </div>
                )}
                {selectedSuggestions.includes("other") && (
                  <Input className="mt-3" {...register("suggestionOther")} placeholder="其他建议内容" />
                )}
              </div>

              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  其他头型 <span className="text-slate-400">（可选）</span>
                </label>
                <Input {...register("otherHeadShape")} placeholder="CR / CVAI 以外的头型问题，如舟状头、三角头" />
              </div>

              <div>
                <label className="text-sm text-slate-600 mb-1 block">检测人员</label>
                <Input {...register("examiner")} placeholder="检测人员姓名（自动记住上次填写）" />
              </div>
            </div>

            {/* 备注 */}
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">
                备注 <span className="text-slate-400 font-normal">(可选，不打印)</span>
              </label>
              <textarea
                {...register("remark")}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                rows={2}
                placeholder="输入备注信息..."
              />
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t flex justify-end gap-3 flex-shrink-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={isSubmitting || (isEdit && !measurement)}>
              {isSubmitting ? "保存中..." : isEdit ? "保存修改" : "保存"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
