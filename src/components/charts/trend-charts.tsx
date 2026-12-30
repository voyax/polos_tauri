import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { HC_STANDARD_LABEL, type HCGender } from "@/lib/data/hc-percentiles";
import { headCircumferenceChartPoints } from "@/lib/calculators";
import { CranialScatterChart } from "./medical-charts";
import { HeadCircumferenceChart } from "./hc-growth-chart";
import type { Measurement } from "@/types";

interface Props {
  measurements: Measurement[];
  gender: HCGender;
  /** 是否开启头围测量；关闭时不显示头围生长曲线 */
  showHeadCircumference: boolean;
}

export function TrendCharts({ measurements, gender, showHeadCircumference }: Props) {
  // 没有可画的头围测量点（关闭、均未测或超出参考月龄）时不显示生长曲线
  const showGrowthChart = headCircumferenceChartPoints(measurements, showHeadCircumference).length > 0;

  if (measurements.length < 1) {
    return (
      <div className="py-12 text-center text-slate-400">
        <p>暂无测量记录</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. 发育趋势分布 (CR vs CVAI) */}
      <Card className="overflow-visible">
        <CardHeader>
          <CardTitle className="text-base font-medium">发育趋势分布</CardTitle>
          <p className="text-xs text-slate-500">追踪头型变化轨迹（1, 2, 3… 按测量时间先后编号）</p>
        </CardHeader>
        <CardContent className="overflow-visible">
          <CranialScatterChart data={measurements} />
        </CardContent>
      </Card>

      {/* 2. 头围生长曲线 */}
      {showGrowthChart && (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-base font-medium">
              {gender === "male" ? "男" : "女"}童头围生长曲线
            </CardTitle>
            <p className="text-xs text-slate-500">参考标准：{HC_STANDARD_LABEL}《7岁以下儿童生长标准》</p>
          </CardHeader>
          <CardContent>
            <HeadCircumferenceChart measurements={measurements} gender={gender} height={360} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
