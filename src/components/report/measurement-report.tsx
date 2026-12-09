// 报告弹窗：屏幕预览 + 打印
//
// 打印方案：报告通过 React Portal 渲染到 document.body 下独立的 .print-root 节点。
// 打印样式（report.css）会隐藏 body 下其他所有节点，只输出 .print-root，
// 不再依赖滚动弹窗 + visibility 的方式（该方式在 WebView 中会打印出空白页）。
// 图表使用固定宽高渲染，不依赖 ResponsiveContainer 测量。

import { invoke } from "@tauri-apps/api/core";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Printer, Edit, X } from "lucide-react";
import { Button } from "@/components/ui";
import { useHospitalConfig } from "@/hooks";
import type { HospitalConfig, Infant, Measurement } from "@/types";
import { ReportDocument } from "./report-document";

export interface MeasurementReportViewProps {
  infant: Infant;
  measurements: Measurement[];
  measurementId: number;
  config?: Pick<HospitalConfig, "hospitalName" | "reportTitle" | "logoPath">;
  onClose?: () => void;
  /** 打开测量编辑（建议、检测人员等报告字段） */
  onEdit?: () => void;
}

/** 打印根节点：挂在 document.body 下，屏幕上隐藏，仅打印时显示 */
export function PrintPortal({ children }: { children: React.ReactNode }) {
  return createPortal(<div className="print-root">{children}</div>, document.body);
}

/**
 * 打印报告。macOS 桌面端（WKWebView）不响应 window.print()，改由 Rust 端调用原生打印；
 * Windows（WebView2）和浏览器里直接用 window.print()。
 */
export async function printReport() {
  const inTauri = "__TAURI_INTERNALS__" in window;
  const isMac = /Mac/i.test(navigator.userAgent);
  if (inTauri && isMac) {
    try {
      await invoke("print_webview");
      return;
    } catch (e) {
      console.error("native print failed, falling back to window.print()", e);
    }
  }
  window.print();
}

export function MeasurementReportView({
  infant,
  measurements,
  measurementId,
  config,
  onClose,
  onEdit,
}: MeasurementReportViewProps) {
  const measurement = measurements.find((m) => m.id === measurementId);

  // Esc 关闭
  useEffect(() => {
    if (!onClose) return;
    const handler = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const doc = measurement ? (
    <ReportDocument
      infant={infant}
      measurement={measurement}
      measurements={measurements}
      hospitalName={config?.hospitalName}
      reportTitle={config?.reportTitle}
      logoPath={config?.logoPath}
    />
  ) : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center report-modal">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-slate-100 rounded-lg shadow-xl w-[min(900px,96vw)] h-[94vh] flex flex-col overflow-hidden">
        {/* 工具栏 */}
        <div className="flex items-center justify-between px-4 py-3 bg-white border-b flex-shrink-0">
          <span className="font-medium text-slate-700">报告预览</span>
          <div className="flex items-center gap-2">
            {onEdit && (
              <Button variant="outline" size="sm" onClick={onEdit}>
                <Edit className="h-4 w-4" />
                编辑报告内容
              </Button>
            )}
            <Button size="sm" onClick={printReport} disabled={!measurement}>
              <Printer className="h-4 w-4" />
              打印报告
            </Button>
            {onClose && (
              <button className="ml-2 text-slate-400 hover:text-slate-600" onClick={onClose} aria-label="关闭">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* 预览（可滚动） */}
        <div className="flex-1 overflow-auto py-6">
          {doc ?? <div className="p-8 text-center text-slate-500">未找到该测量记录</div>}
        </div>
      </div>

      {/* 打印专用副本 */}
      {doc && <PrintPortal>{doc}</PrintPortal>}
    </div>
  );
}

/** 报告弹窗（读取医院配置） */
export function MeasurementReport(props: Omit<MeasurementReportViewProps, "config">) {
  const { data: config } = useHospitalConfig();
  return <MeasurementReportView {...props} config={config} />;
}
