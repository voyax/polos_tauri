// 头围生长曲线（WS/T 423-2022 百分位 + 宝宝测量点）
//
// - 参考曲线只使用标准表格中的数据点（0～24 月逐月，之后 27/30/33/36 月），不插入任何额外点，
//   因此曲线不会因为宝宝测量点而出现“波动”。
// - 宝宝的测量值作为独立数据系列，按精确的矫正月龄绘制；每次测量一个点，互不覆盖。
// - 传入 width 时使用固定尺寸（用于打印），否则使用 ResponsiveContainer。

import { useMemo } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getHCData,
  getSmoothedHCData,
  PERCENTILE_KEYS,
  type HCPercentileRow,
  HC_MAX_MONTH,
  HC_STANDARD_LABEL,
  type HCGender,
  type PercentileKey,
} from "@/lib/data/hc-percentiles";
import { daysToMonths, formatAgeDays, isValidMeasurementValue } from "@/lib/calculators";

export interface HCPoint {
  id: number;
  measureDate: string;
  correctedAgeDays: number;
  /** 头围 (mm)；未测（null）的记录不画点 */
  headCircumference: number | null;
}

interface Props {
  measurements: HCPoint[];
  gender: HCGender;
  /** 固定宽度（打印用）；不传则自适应容器宽度 */
  width?: number;
  height?: number;
  /** 是否启用动画（打印时应关闭） */
  animate?: boolean;
  showLegend?: boolean;
}

export const PERCENTILE_STYLES: Record<PercentileKey, { stroke: string; strokeWidth: number; strokeDasharray: string }> = {
  P3: { stroke: "#ef4444", strokeWidth: 1.5, strokeDasharray: "5 3" },
  P10: { stroke: "#f97316", strokeWidth: 1, strokeDasharray: "3 3" },
  P25: { stroke: "#eab308", strokeWidth: 1, strokeDasharray: "2 2" },
  P50: { stroke: "#16a34a", strokeWidth: 2, strokeDasharray: "0" },
  P75: { stroke: "#eab308", strokeWidth: 1, strokeDasharray: "2 2" },
  P90: { stroke: "#f97316", strokeWidth: 1, strokeDasharray: "3 3" },
  P97: { stroke: "#ef4444", strokeWidth: 1.5, strokeDasharray: "5 3" },
};

const LINE_ORDER: PercentileKey[] = ["P97", "P90", "P75", "P50", "P25", "P10", "P3"];
const BABY_COLOR = "#2563eb";

/** 横轴最大月龄：至少 24 月；超过 24 月时向上取到下一个表格年龄（3 月间隔），最多 36 月 */
export function getXAxisMax(maxAgeMonths: number): number {
  const m = Math.ceil(Math.max(0, maxAgeMonths));
  if (m <= 24) return 24;
  return Math.min(HC_MAX_MONTH, Math.ceil(m / 3) * 3);
}

export function HeadCircumferenceChart({
  measurements,
  gender,
  width,
  height = 360,
  animate = true,
  showLegend = true,
}: Props) {
  // 宝宝测量点：按日期升序，横坐标为精确矫正月龄；未测头围的记录不画点（序号仍按全部测量计）
  const babyData = useMemo(
    () =>
      [...measurements]
        .sort((a, b) => a.measureDate.localeCompare(b.measureDate) || a.id - b.id)
        .map((m, idx) => ({
          key: m.id,
          index: idx + 1,
          month: daysToMonths(m.correctedAgeDays),
          babyHC: m.headCircumference,
          ageLabel: formatAgeDays(m.correctedAgeDays),
          measureDate: m.measureDate,
        }))
        .filter(
          (d): d is typeof d & { babyHC: number } => isValidMeasurementValue(d.babyHC) && d.month <= HC_MAX_MONTH
        ),
    [measurements]
  );

  const xMax = useMemo(
    () => getXAxisMax(Math.max(0, ...babyData.map((d) => d.month))),
    [babyData]
  );

  // 参考曲线：标准表格中的月龄点，数值经平滑（与原表偏差 ≤ 0.5 mm，见 getSmoothedHCData）；
  // 标准表单位为 cm，图中统一换算为 mm
  const referenceData = useMemo(
    () =>
      getSmoothedHCData(gender)
        .filter((d) => d.month <= xMax)
        .map((d) => {
          const mm = { ...d } as HCPercentileRow;
          for (const k of PERCENTILE_KEYS) mm[k] = d[k] * 10;
          return { ...mm, band: [mm.P3, mm.P97] as [number, number] };
        }),
    [gender, xMax]
  );

  // 提示框显示标准表原值（mm），曲线为平滑值
  const rawByMonth = useMemo(
    () => new Map(getHCData(gender).map((r) => [r.month, r])),
    [gender]
  );

  const yDomain = useMemo(() => {
    const values = [
      ...referenceData.flatMap((d) => [d.P3, d.P97]),
      ...babyData.map((d) => d.babyHC),
    ];
    const min = Math.floor((Math.min(...values) - 10) / 20) * 20;
    const max = Math.ceil((Math.max(...values) + 10) / 20) * 20;
    return [min, max] as [number, number];
  }, [referenceData, babyData]);

  const yTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let v = yDomain[0]; v <= yDomain[1]; v += 20) ticks.push(v);
    return ticks;
  }, [yDomain]);

  const xTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let v = 0; v <= xMax; v += 3) ticks.push(v);
    return ticks;
  }, [xMax]);

  const chart = (
    <ComposedChart
      width={width}
      height={width ? height : undefined}
      data={referenceData}
      margin={{ top: 12, right: 36, left: 4, bottom: 24 }}
    >
      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
      <XAxis
        dataKey="month"
        type="number"
        domain={[0, xMax]}
        ticks={xTicks}
        allowDataOverflow
        tick={{ fontSize: 11, fill: "#475569" }}
        stroke="#94a3b8"
        tickFormatter={(v) => `${v}月`}
        label={{ value: "矫正月龄", position: "bottom", offset: 6, fontSize: 11, fill: "#64748b" }}
      />
      <YAxis
        domain={yDomain}
        ticks={yTicks}
        allowDataOverflow
        tick={{ fontSize: 11, fill: "#475569" }}
        stroke="#94a3b8"
        width={52}
        label={{ value: "头围 (mm)", angle: -90, position: "insideLeft", offset: 8, fontSize: 11, fill: "#64748b" }}
      />

      {!width && (
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const baby = payload.find((p) => p.dataKey === "babyHC")?.payload as
              | (typeof babyData)[number]
              | undefined;
            const ref = payload[0]?.payload as Record<string, number>;
            return (
              <div className="bg-white rounded-lg shadow-lg border border-slate-200 p-3 text-xs">
                {baby ? (
                  <>
                    <div className="font-medium text-slate-700 mb-1">
                      第 {baby.index} 次测量 · {baby.measureDate}
                    </div>
                    <div className="text-slate-500 mb-1">矫正月龄 {baby.ageLabel}</div>
                    <div className="font-bold text-blue-600">头围 {baby.babyHC.toFixed(1)} mm</div>
                  </>
                ) : (
                  <>
                    <div className="font-medium text-slate-700 mb-1">{ref?.month} 月</div>
                    <div className="space-y-0.5 text-slate-500">
                      {LINE_ORDER.map((k) => (
                        <div key={k}>
                          {k}: {((rawByMonth.get(ref?.month)?.[k] ?? NaN) * 10).toFixed(1)} mm
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          }}
        />
      )}

      {/* P3～P97 区域 */}
      <Area
        type="monotone"
        dataKey="band"
        stroke="none"
        fill="#22c55e"
        fillOpacity={0.08}
        isAnimationActive={false}
        activeDot={false}
      />

      {LINE_ORDER.map((k) => (
        <Line
          key={k}
          type="monotone"
          dataKey={k}
          {...PERCENTILE_STYLES[k]}
          dot={false}
          activeDot={false}
          isAnimationActive={false}
          label={(props: { x?: number | string; y?: number | string; index?: number }) =>
            props.index === referenceData.length - 1 ? (
              <text
                key={`label-${k}`}
                x={Number(props.x) + 4}
                y={Number(props.y) + 3}
                fontSize={9}
                fill={PERCENTILE_STYLES[k].stroke}
              >
                {k}
              </text>
            ) : (
              <g key={`label-${k}-${props.index}`} />
            )
          }
        />
      ))}

      {/* 宝宝测量值：独立数据系列；单调平滑连线（经过每个测量点，两点之间不会凸出或回落） */}
      <Line
        data={babyData}
        dataKey="babyHC"
        type="monotone"
        stroke={BABY_COLOR}
        strokeWidth={2.5}
        dot={{ r: 4.5, fill: BABY_COLOR, strokeWidth: 2, stroke: "#fff" }}
        activeDot={{ r: 6, fill: BABY_COLOR, strokeWidth: 2, stroke: "#fff" }}
        isAnimationActive={animate}
      />
    </ComposedChart>
  );

  return (
    <div className="hc-growth-chart">
      {width ? (
        chart
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          {chart}
        </ResponsiveContainer>
      )}
      {showLegend && (
        <div style={legendStyle}>
          <LegendItem color="#ef4444" label="P3 / P97" dashed />
          <LegendItem color="#f97316" label="P10 / P90" dashed />
          <LegendItem color="#eab308" label="P25 / P75" dashed />
          <LegendItem color="#16a34a" label="P50" />
          <span style={legendItemStyle}>
            <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", backgroundColor: BABY_COLOR }} />
            宝宝
          </span>
          <span style={{ color: "#94a3b8" }}>参考标准：{HC_STANDARD_LABEL}</span>
        </div>
      )}
    </div>
  );
}

// 图例使用内联样式，保证打印时不依赖工具类样式
const legendStyle: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  columnGap: 16,
  rowGap: 4,
  marginTop: 8,
  fontSize: 11,
  color: "#64748b",
};
const legendItemStyle: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 4 };

function LegendItem({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span style={legendItemStyle}>
      <span
        style={{ display: "inline-block", width: 16, borderTop: `2px ${dashed ? "dashed" : "solid"} ${color}` }}
      />
      {label}
    </span>
  );
}
