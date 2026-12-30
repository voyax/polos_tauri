// 测量记录详情（只读）：展示录入时的全部内容，可从这里进入编辑或查看报告

import { useEscapeKey } from "@/hooks/use-escape-key";
import { X, Edit, FileText } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { GradeBadge } from "@/components/common";
import {
  gradeAll,
  formatCR,
  formatCVAI,
  formatMM,
  formatAgeDays,
  shouldUseCorrectedAge,
  visibleHeadCircumference,
  headCircumferenceBand,
  HC_NOT_MEASURED,
} from "@/lib/calculators";
import { formatDate } from "@/lib/utils";
import { suggestionLabels, type Infant, type Measurement } from "@/types";

interface Props {
  infant: Infant;
  measurement: Measurement;
  /** 是否开启头围测量；关闭时不显示头围 */
  showHeadCircumference: boolean;
  onClose: () => void;
  onEdit: () => void;
  onReport: () => void;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <div className="text-sm font-medium text-slate-800">{children}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="p-4 rounded-lg border border-slate-200">
      <p className="text-xs font-medium text-slate-500 mb-3">{title}</p>
      {children}
    </div>
  );
}

const empty = <span className="text-slate-400 font-normal">—</span>;

export function MeasurementDetailDialog({
  infant,
  measurement: m,
  showHeadCircumference,
  onClose,
  onEdit,
  onReport,
}: Props) {
  useEscapeKey(true, onClose);
  const grades = gradeAll(m);
  const corrected = shouldUseCorrectedAge(infant.birthDate, infant.gestationalDays, m.measureDate);
  const hc = visibleHeadCircumference(m, showHeadCircumference);
  const band = headCircumferenceBand(hc, m.correctedAgeDays, infant.gender);
  const suggestions = suggestionLabels(m.suggestions);
  const mm = (v: number) => <span className="tabular-nums">{formatMM(v)} mm</span>;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <Card className="relative w-[600px] max-h-[92vh] flex flex-col overflow-hidden">
        <button
          type="button"
          className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 z-10"
          onClick={onClose}
          aria-label="关闭"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          <div className="pr-8">
            <h2 className="text-base font-semibold text-slate-900">{formatDate(m.measureDate)}</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {infant.name} · {infant.gender === "male" ? "男" : "女"}
            </p>
          </div>

          <Section title="评估结果">
            <div className="grid grid-cols-2 gap-4">
              <Field label="颅骨指数 CR(%)">
                <div className="flex items-center gap-2">
                  <span className="tabular-nums">{formatCR(m.cr)}</span>
                  <GradeBadge grade={grades.cr} />
                </div>
              </Field>
              <Field label="斜头指数 CVAI(%)">
                <div className="flex items-center gap-2">
                  <span className="tabular-nums">{formatCVAI(m.cvai)}</span>
                  <GradeBadge grade={grades.cvai} />
                </div>
              </Field>
              {showHeadCircumference && (
                <Field label="头围 (mm)">
                  {hc === null ? (
                    <span className="text-slate-400 font-normal">{HC_NOT_MEASURED}</span>
                  ) : (
                    <>
                      <span className="tabular-nums">{hc.toFixed(1)}</span>
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        {band ? `${band.range}，${band.level}` : "超出 0～3 岁参考范围"}
                      </span>
                    </>
                  )}
                </Field>
              )}
              <Field label={corrected ? "矫正月龄" : "月龄"}>{formatAgeDays(m.correctedAgeDays)}</Field>
              {m.otherHeadShape?.trim() && (
                <div className="col-span-2">
                  <Field label="其他头型">{m.otherHeadShape}</Field>
                </div>
              )}
            </div>
          </Section>

          <Section title="测量读数">
            <div className="grid grid-cols-2 gap-4">
              <Field label="最大横径W">{mm(m.width)}</Field>
              <Field label="最大前后径L">{mm(m.length)}</Field>
              <Field label="左眉右枕径D1">{mm(m.diagonalA)}</Field>
              <Field label="右眉左枕径D2">{mm(m.diagonalB)}</Field>
            </div>
          </Section>

          <Section title="报告信息">
            <div className="space-y-4">
              <Field label="建议">
                {suggestions.length ? (
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs">
                        {s}
                      </span>
                    ))}
                  </div>
                ) : (
                  empty
                )}
              </Field>
              <Field label="检测人员">{m.examiner || empty}</Field>
            </div>
          </Section>

          {m.remark?.trim() && (
            <Section title="备注（不打印）">
              <p className="text-sm text-slate-800 whitespace-pre-wrap">{m.remark}</p>
            </Section>
          )}

          <p className="text-xs text-slate-400">
            录入时间 {formatDate(m.createdAt, "datetime")}
            {m.updatedAt && m.updatedAt !== m.createdAt ? ` · 最后修改 ${formatDate(m.updatedAt, "datetime")}` : ""}
          </p>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t flex justify-end gap-3 flex-shrink-0">
          <Button type="button" variant="outline" onClick={onReport}>
            <FileText className="w-4 h-4" />
            查看报告
          </Button>
          <Button type="button" onClick={onEdit}>
            <Edit className="w-4 h-4" />
            编辑
          </Button>
        </div>
      </Card>
    </div>
  );
}
