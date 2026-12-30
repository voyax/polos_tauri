// DEV ONLY —— 报告渲染测试页
// 在浏览器中无法使用 Tauri SQL 插件，这里直接用示例数据驱动与应用相同的报告组件
// （MeasurementReportView + PrintPortal + HeadCircumferenceChart），用于无头 Chromium 截图 / 打印 PDF。
//   ?view=report  女童报告（默认）
//   ?view=boy     男童头围曲线（1.4 / 2.6 / 5.1 月）
//   ?view=card    测量记录卡片
//   ?view=detail  测量详情（只读）
import React from "react";
import ReactDOM from "react-dom/client";
import "./harness.css";
import { MeasurementReportView } from "@/components/report/measurement-report";
import { HeadCircumferenceChart } from "@/components/charts/hc-growth-chart";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MeasurementCard } from "@/pages/infant/infant-detail-panel";
import { MeasurementDetailDialog } from "@/pages/measurement/measurement-detail-dialog";
import { calculateHeadIndices, calculateCorrectedAgeDays } from "@/lib/calculators";
import type { Infant, Measurement, ReportSuggestions } from "@/types";

function makeMeasurement(
  infant: Infant,
  id: number,
  measureDate: string,
  v: { width: number; length: number; diagonalA: number; diagonalB: number; headCircumference: number },
  extra: { suggestions?: ReportSuggestions; examiner?: string; otherHeadShape?: string } = {}
): Measurement {
  const { cr, cvai } = calculateHeadIndices(v);
  return {
    id,
    infantId: infant.id,
    measureDate,
    ...v,
    cr,
    cvai,
    correctedAgeDays: calculateCorrectedAgeDays(infant.birthDate, infant.gestationalDays, measureDate),
    suggestions: extra.suggestions ?? { items: [] },
    otherHeadShape: extra.otherHeadShape,
    examiner: extra.examiner,
    createdAt: `${measureDate} 02:00:00`,
    updatedAt: `${measureDate} 02:00:00`,
  };
}

const girl: Infant = {
  id: 1,
  name: "测试宝宝",
  gender: "female",
  birthDate: "2024-10-12",
  gestationalDays: 280, // 40-0周
  phone: "13800000000",
  idNumber: "TEST000001",
  ethnicity: "汉族",
  sleepPosition: "左右侧睡",
  incubator: "否",
  deliveryMode: "顺产",
  createdAt: "2024-12-20 02:00:00",
  updatedAt: "2024-12-20 02:00:00",
};

const girlMeasurements: Measurement[] = [
  makeMeasurement(girl, 1, "2024-12-20", { width: 120.4, length: 143.6, diagonalA: 146.0, diagonalB: 138.2, headCircumference: 386.0 }, { examiner: "测试医生" }),
  makeMeasurement(girl, 2, "2025-02-15", { width: 124.6, length: 150.9, diagonalA: 152.3, diagonalB: 145.0, headCircumference: 406.0 }, { examiner: "测试医生" }),
  makeMeasurement(
    girl,
    3,
    "2025-04-09",
    { width: 128.5, length: 157.0, diagonalA: 157.0, diagonalB: 149.9, headCircumference: 420.0 },
    {
      examiner: "测试医生",
      suggestions: { items: ["tummy_time", "right_side", "recheck"], recheckMonths: 1 },
    }
  ),
].reverse(); // 与数据库一致：按日期降序

const boy: Infant = {
  id: 2,
  name: "测试男宝",
  gender: "male",
  birthDate: "2025-01-01",
  gestationalDays: 280,
  phone: "13900000000",
  createdAt: "2025-02-13 02:00:00",
  updatedAt: "2025-02-13 02:00:00",
};

// 矫正月龄 1.4 / 2.6 / 5.1 月（43 / 79 / 155 天）
const boyMeasurements: Measurement[] = [
  makeMeasurement(boy, 11, "2025-02-13", { width: 118.0, length: 140.0, diagonalA: 142.0, diagonalB: 139.0, headCircumference: 382.0 }),
  makeMeasurement(boy, 12, "2025-03-21", { width: 121.0, length: 145.0, diagonalA: 147.0, diagonalB: 144.0, headCircumference: 406.0 }),
  makeMeasurement(boy, 13, "2025-06-05", { width: 127.0, length: 152.0, diagonalA: 154.0, diagonalB: 150.0, headCircumference: 434.0 }),
];

function App() {
  const view = new URLSearchParams(location.search).get("view") ?? "report";
  if (view === "card") {
    return (
      <QueryClientProvider client={new QueryClient()}>
        <div id="card" style={{ padding: 24, background: "#f8fafc", width: 760 }}>
          <MeasurementCard measurement={girlMeasurements[0]} infant={girl} showHeadCircumference onDetail={() => {}} onEdit={() => {}} onReport={() => {}} />
        </div>
      </QueryClientProvider>
    );
  }
  if (view === "detail") {
    const m = { ...girlMeasurements[0], otherHeadShape: "", remark: "家长反馈宝宝习惯向右侧睡" };
    return (
      <MeasurementDetailDialog
        infant={girl}
        measurement={m}
        showHeadCircumference
        onClose={() => {}}
        onEdit={() => {}}
        onReport={() => {}}
      />
    );
  }
  if (view === "boy") {
    return (
      <div style={{ padding: 24, background: "#fff", width: 900 }} id="boy-chart">
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>男童头围生长曲线</h2>
        <p style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>
          测量点矫正月龄：{boyMeasurements.map((m) => (m.correctedAgeDays / 30.4375).toFixed(1)).join(" / ")} 月
        </p>
        <HeadCircumferenceChart measurements={boyMeasurements} gender="male" height={420} animate={false} />
      </div>
    );
  }
  return (
    <MeasurementReportView
      infant={girl}
      measurements={girlMeasurements}
      measurementId={3}
      config={{ hospitalName: "测试医院（演示数据）", reportTitle: "小儿头型测量报告", headCircumferenceEnabled: true }}
      onClose={() => {}}
      onEdit={() => {}}
    />
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
