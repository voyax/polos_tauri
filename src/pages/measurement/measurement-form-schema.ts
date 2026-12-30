// 测量记录表单的校验规则（纯函数，便于测试）
// 头围是否录入取决于设置中的「头围测量」开关：
//   开启：新建必填；编辑时原记录已有头围则必填，原记录未测则可留空（补录）
//   关闭：不显示头围输入框；新建存为未测，编辑不改动已保存的头围

import { z } from "zod";
import { format } from "date-fns";
import { parseMeasurementValue } from "@/lib/calculators";

// 合理范围（用于输入校验）
export const LENGTH_RANGE_MM = { min: 80, max: 250 };
export const HC_RANGE_MM = { min: 250, max: 600 };

/** 头围输入框的状态 */
export type HeadCircumferenceMode = "required" | "optional" | "hidden";

/** 由开关和原记录决定头围输入框的状态（originalValue：编辑时原记录的头围，新建时不传） */
export function headCircumferenceMode(
  enabled: boolean,
  isEdit: boolean,
  originalValue?: number | null
): HeadCircumferenceMode {
  if (!enabled) return "hidden";
  return isEdit && originalValue === null ? "optional" : "required";
}

// 数值输入以字符串保存在表单中，便于按尺规读数格式显示一位小数（如 157.0）
// 数值须为有限且大于 0 的数字；required 为 false 时允许留空
const numberField = (label: string, range: { min: number; max: number }, unit: string, required = true) =>
  z
    .string()
    .trim()
    .refine((v) => !required || v !== "", `请输入${label}`)
    .refine((v) => v === "" || parseMeasurementValue(v) !== null, "请输入大于 0 的数字")
    .refine(
      (v) => v === "" || (Number(v) >= range.min && Number(v) <= range.max),
      `${label}应在 ${range.min}～${range.max} ${unit} 之间`
    );
const lengthField = (label: string) => numberField(label, LENGTH_RANGE_MM, "mm");

/** 表单字符串 → 数值（非法时为 NaN） */
export const num = (v: string | undefined) => (v === undefined || v.trim() === "" ? NaN : Number(v));
/** 数值 → 一位小数字符串 */
export const fixed1 = (v: number) => v.toFixed(1);

export function buildSchema(birthDate: string, hcMode: HeadCircumferenceMode = "required") {
  return z
    .object({
      measureDate: z.string().min(1, "请选择测量日期"),
      width: lengthField("最大横径W"),
      length: lengthField("最大前后径L"),
      diagonalA: lengthField("左眉右枕径D1"),
      diagonalB: lengthField("右眉左枕径D2"),
      // 关闭头围测量时输入框不显示，其中的值不校验也不保存
      headCircumference:
        hcMode === "hidden" ? z.string() : numberField("头围", HC_RANGE_MM, "mm", hcMode === "required"),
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

export type FormValues = z.infer<ReturnType<typeof buildSchema>>;

export const round1 = (v: number) => Math.round(v * 10) / 10;

/** 表单中的头围 → 保存值：隐藏时不改动（undefined），留空为未测（null） */
export function headCircumferenceToSave(text: string, hcMode: HeadCircumferenceMode): number | null | undefined {
  if (hcMode === "hidden") return undefined;
  const value = parseMeasurementValue(text);
  return value === null ? null : round1(value);
}
