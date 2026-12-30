// 小儿头型测量报告（纯展示组件，屏幕预览与打印共用）
// 第 1 页：按《2D测量报告模板》排版；第 2 页：头围生长曲线 + 历次测量记录
// 关闭「头围测量」时（包括重打历史记录）不输出头围数值和生长曲线；未测头围的记录同样省略。

import { useMemo } from "react";
import { format } from "date-fns";
import { HeadCircumferenceChart } from "@/components/charts/hc-growth-chart";
import {
  gradeAll,
  formatCR,
  formatCVAI,
  formatMM,
  formatAgeDays,
  formatGestationalAge,
  calculateActualAgeDays,
  shouldUseCorrectedAge,
  visibleHeadCircumference,
  headCircumferenceBand,
  headCircumferenceChartPoints,
  formatHeadCircumference,
  CR_ASSESSMENT_OPTIONS,
  CVAI_ASSESSMENT_OPTIONS,
  REFERENCE_TABLE,
} from "@/lib/calculators";
import { HC_STANDARD_LABEL } from "@/lib/data/hc-percentiles";
import { parseDbDate } from "@/lib/utils";
import { DEFAULT_REPORT_TITLE, type Infant, type Measurement, type SuggestionKey } from "@/types";
import "./report.css";

export interface ReportDocumentProps {
  infant: Infant;
  /** 本次报告对应的测量记录 */
  measurement: Measurement;
  /** 该婴儿的全部测量记录（用于第 2 页曲线与历史表；仅使用本次及之前的记录） */
  measurements: Measurement[];
  hospitalName?: string;
  reportTitle?: string;
  logoPath?: string;
  /** 是否开启头围测量（取当前设置，而不是记录保存时的设置）；默认开启 */
  showHeadCircumference?: boolean;
}

/** 生长曲线的固定尺寸（打印时不能依赖容器测量） */
export const REPORT_CHART_WIDTH = 680;
export const REPORT_CHART_HEIGHT = 440;
const HISTORY_LIMIT = 12;

const dateCN = (value: string) => format(parseDbDate(value), "yyyy年MM月dd日");

/** 按时间排序：日期升序，同日按 id */
const byTime = (a: Measurement, b: Measurement) =>
  a.measureDate.localeCompare(b.measureDate) || a.id - b.id;

export function ReportDocument({
  infant,
  measurement,
  measurements,
  hospitalName,
  reportTitle,
  logoPath,
  showHeadCircumference = true,
}: ReportDocumentProps) {
  const title = reportTitle?.trim() || DEFAULT_REPORT_TITLE;

  // 本次及之前的测量（时间升序）
  const upToCurrent = useMemo(() => {
    const all = measurements.some((m) => m.id === measurement.id)
      ? measurements
      : [...measurements, measurement];
    return [...all].sort(byTime).filter((m) => byTime(m, measurement) <= 0);
  }, [measurements, measurement]);

  return (
    <div className="report-doc">
      <section className="report-sheet">
        <ReportPage1
          infant={infant}
          measurement={measurement}
          hospitalName={hospitalName}
          title={title}
          logoPath={logoPath}
        />
      </section>
      <section className="report-sheet">
        <ReportPage2
          infant={infant}
          measurement={measurement}
          history={upToCurrent}
          hospitalName={hospitalName}
          title={title}
          logoPath={logoPath}
          showHeadCircumference={showHeadCircumference}
        />
      </section>
    </div>
  );
}

function Header({ hospitalName, logoPath }: { hospitalName?: string; logoPath?: string }) {
  return (
    <div className="report-hospital">
      {logoPath && <img src={logoPath} alt="" />}
      <span>{hospitalName || " "}</span>
    </div>
  );
}

function Radio({ on, label }: { on: boolean; label: React.ReactNode }) {
  return (
    <span className="rc-item">
      <span className={on ? "rc on" : "rc"} />
      <span>{label}</span>
    </span>
  );
}

// ---------------- 第 1 页 ----------------

function ReportPage1({
  infant,
  measurement: m,
  hospitalName,
  title,
  logoPath,
}: {
  infant: Infant;
  measurement: Measurement;
  hospitalName?: string;
  title: string;
  logoPath?: string;
}) {
  const grades = gradeAll(m);
  const actualAge = formatAgeDays(calculateActualAgeDays(infant.birthDate, m.measureDate));
  const corrected = shouldUseCorrectedAge(infant.birthDate, infant.gestationalDays, m.measureDate);
  const s = m.suggestions;
  const has = (k: SuggestionKey) => s.items.includes(k);
  const otherShape = m.otherHeadShape?.trim();

  return (
    <div className="report-page">
      <Header hospitalName={hospitalName} logoPath={logoPath} />
      <h1 className="report-title">{title}</h1>

      {/* 基本信息 */}
      <div className="report-box">
        <div className="report-box-title">基本信息</div>
        <table className="report-table">
          <colgroup>
            <col style={{ width: "14%" }} />
            <col style={{ width: "36%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "36%" }} />
          </colgroup>
          <tbody>
            <tr>
              <td>姓名：</td>
              <td className="center">{infant.name}</td>
              <td>ID：</td>
              <td className="center">{infant.idNumber || ""}</td>
            </tr>
            <tr>
              <td>性别：</td>
              <td className="center">{infant.gender === "male" ? "男" : "女"}</td>
              <td>民族：</td>
              <td className="center">{infant.ethnicity || ""}</td>
            </tr>
            <tr>
              <td>出生日期：</td>
              <td className="center">{dateCN(infant.birthDate)}</td>
              <td>年龄：</td>
              <td className="center">
                {actualAge}
                {corrected && (
                  <div style={{ fontSize: 12 }}>（矫正月龄 {formatAgeDays(m.correctedAgeDays)}）</div>
                )}
              </td>
            </tr>
            <tr>
              <td>较多睡姿：</td>
              <td className="center">{infant.sleepPosition || ""}</td>
              <td>是否睡过保温箱：</td>
              <td className="center">{infant.incubator || ""}</td>
            </tr>
            <tr>
              <td>产式：</td>
              <td className="center">{infant.deliveryMode || ""}</td>
              <td>孕周：</td>
              <td className="center">{formatGestationalAge(infant.gestationalDays, "-")}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 测量结果 */}
      <div className="report-box">
        <div className="report-box-title">测量结果</div>
        <table className="report-table">
          <colgroup>
            <col style={{ width: "22%" }} />
            <col style={{ width: "29%" }} />
            <col style={{ width: "49%" }} />
          </colgroup>
          <tbody>
            <tr>
              <td>指数类型</td>
              <td>测量输入值(mm)</td>
              <td>头型评估</td>
            </tr>
            <tr>
              <td>
                颅骨指数：{formatCR(m.cr)}
                <br />
                CR(%)
              </td>
              <td>
                最大横径W ：{formatMM(m.width)}
                <br />
                最大前后径L：{formatMM(m.length)}
              </td>
              <td>
                <div className="rc-group">
                  {CR_ASSESSMENT_OPTIONS[0].map((o) => (
                    <Radio key={o.label} on={o.match(grades.cr)} label={o.label} />
                  ))}
                </div>
                <div className="rc-group right" style={{ marginTop: 4 }}>
                  {CR_ASSESSMENT_OPTIONS[1].map((o) => (
                    <Radio key={o.label} on={o.match(grades.cr)} label={o.label} />
                  ))}
                </div>
              </td>
            </tr>
            <tr>
              <td>
                斜头指数：{formatCVAI(m.cvai)}
                <br />
                CVAI(%)
              </td>
              <td>
                左眉右枕径D1：{formatMM(m.diagonalA)}
                <br />
                右眉左枕径D2：{formatMM(m.diagonalB)}
              </td>
              <td>
                <div className="rc-group">
                  {CVAI_ASSESSMENT_OPTIONS.map((o) => (
                    <Radio key={o.label} on={o.match(grades.cvai)} label={o.label} />
                  ))}
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="report-note">
                *以上数据仅表示本次检查时的状态，请结合临床
              </td>
              <td>
                <Radio on={!!otherShape} label={<>其他头型：{otherShape ?? ""}</>} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 建议 */}
      <div className="report-box">
        <div className="report-box-title">建议</div>
        <table className="report-table">
          <tbody>
            <tr>
              <td>
                <div className="rc-group" style={{ columnGap: 22 }}>
                  <Radio on={has("tummy_time")} label="多趴玩" />
                  <Radio on={has("supine")} label="多仰睡" />
                  <Radio on={has("left_side")} label="多左侧睡" />
                  <Radio on={has("right_side")} label="多右侧睡" />
                  <Radio on={has("left_back")} label="多左后侧睡" />
                  <Radio on={has("right_back")} label="多右后侧睡" />
                </div>
              </td>
            </tr>
            <tr>
              <td>
                <div className="rc-group" style={{ columnGap: 44 }}>
                  <Radio
                    on={has("recheck")}
                    label={
                      <>
                        <span className="rc-blank">
                          {has("recheck") && s.recheckMonths ? s.recheckMonths : " "}
                        </span>
                        个月后复查
                      </>
                    }
                  />
                  <Radio on={has("scan_3d")} label="3D头型测量" />
                  <Radio on={has("orthotic")} label="矫正治疗" />
                  <Radio on={has("neurosurgery")} label="神经外科就诊" />
                </div>
              </td>
            </tr>
            <tr>
              <td>
                <Radio
                  on={has("other")}
                  label={<>其他：{has("other") ? s.otherText ?? "" : ""}</>}
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 参考值 */}
      <div className="report-box">
        <div className="report-box-title">参考值</div>
        <table className="report-table">
          <colgroup>
            <col style={{ width: "20%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "20%" }} />
          </colgroup>
          <tbody>
            <tr>
              <td />
              <td className="center">正常</td>
              <td className="center">轻度</td>
              <td className="center">中度</td>
              <td className="center">重度</td>
            </tr>
            {REFERENCE_TABLE.map((row) => (
              <tr key={row.label}>
                <td className="center">{row.label}</td>
                {row.values.map((v, i) => (
                  <td key={i} className="center">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="report-footer">
        <span>日期：{dateCN(m.measureDate)}</span>
        <span>检测人员：{m.examiner || ""}</span>
      </div>
    </div>
  );
}

// ---------------- 第 2 页 ----------------

function ReportPage2({
  infant,
  measurement,
  history,
  hospitalName,
  title,
  logoPath,
  showHeadCircumference,
}: {
  infant: Infant;
  measurement: Measurement;
  history: Measurement[];
  hospitalName?: string;
  title: string;
  logoPath?: string;
  showHeadCircumference: boolean;
}) {
  const genderLabel = infant.gender === "male" ? "男" : "女";
  // 本次头围：关闭头围测量或本次未测时为 null，不输出「本次头围」一行
  const currentHC = visibleHeadCircumference(measurement, showHeadCircumference);
  const band = headCircumferenceBand(currentHC, measurement.correctedAgeDays, infant.gender);
  const corrected = shouldUseCorrectedAge(infant.birthDate, infant.gestationalDays, measurement.measureDate);
  const rows = history.slice(-HISTORY_LIMIT).reverse();
  // 生长曲线：报告范围内至少有一个可画的头围测量点才输出
  const showChart = headCircumferenceChartPoints(history, showHeadCircumference).length > 0;
  // 历史表的头围两列：表中至少有一条已测记录才输出
  const showHCColumns = rows.some((m) => visibleHeadCircumference(m, showHeadCircumference) !== null);
  // 早产儿 24 月后改用实际月龄：历史表中可能同时有矫正与未矫正的记录
  const rowCorrected = rows.map((m) => shouldUseCorrectedAge(infant.birthDate, infant.gestationalDays, m.measureDate));
  const ageHeader = rowCorrected.every(Boolean)
    ? "矫正月龄"
    : rowCorrected.some(Boolean)
      ? "月龄（*为矫正）"
      : "月龄";

  return (
    <div className="report-page">
      <Header hospitalName={hospitalName} logoPath={logoPath} />
      <div className="report-subtitle">
        {title} · {showChart ? "头围生长曲线" : "历次测量记录"}
      </div>
      <div className="report-meta">
        <span>
          姓名：{infant.name}　性别：{genderLabel}　出生日期：{dateCN(infant.birthDate)}
        </span>
        <span>检查日期：{dateCN(measurement.measureDate)}</span>
      </div>

      {showChart && (
        <div className="report-box">
          <div className="report-box-title">
            {genderLabel}童头围生长曲线（{HC_STANDARD_LABEL} 0～3岁{genderLabel}童年龄别头围百分位数）
          </div>
          <div className="report-chart">
            <HeadCircumferenceChart
              measurements={history}
              gender={infant.gender}
              width={REPORT_CHART_WIDTH}
              height={REPORT_CHART_HEIGHT}
              animate={false}
            />
          </div>
          {currentHC !== null && (
            <div className="report-chart-summary">
              本次头围 <b>{currentHC.toFixed(1)} mm</b>，{corrected ? "矫正月龄" : "月龄"}{" "}
              {formatAgeDays(measurement.correctedAgeDays)}
              {band ? (
                <>
                  ，位于 <b>{band.range}</b>，评价为「<b>{band.level}</b>」。
                </>
              ) : (
                "，超出 0～3 岁参考范围。"
              )}
              <span className="muted">（≥P97 上；P75～P97 中上；P25～P75 中；P3～P25 中下；&lt;P3 下）</span>
            </div>
          )}
        </div>
      )}

      <div className="report-box">
        <div className="report-box-title">历次测量记录</div>
        <table className="report-table report-history">
          <thead>
            <tr>
              <th>测量日期</th>
              <th>{ageHeader}</th>
              <th>CR(%)</th>
              <th>CVAI(%)</th>
              {showHCColumns && (
                <>
                  <th>头围(mm)</th>
                  <th>头围评价</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((m, i) => {
              const g = gradeAll(m);
              const hc = visibleHeadCircumference(m, showHeadCircumference);
              const b = headCircumferenceBand(hc, m.correctedAgeDays, infant.gender);
              return (
                <tr key={m.id} className={m.id === measurement.id ? "current" : undefined}>
                  <td>
                    {format(parseDbDate(m.measureDate), "yyyy-MM-dd")}
                    {m.id === measurement.id ? "（本次）" : ""}
                  </td>
                  <td>
                    {formatAgeDays(m.correctedAgeDays)}
                    {ageHeader === "月龄（*为矫正）" && rowCorrected[i] ? "*" : ""}
                  </td>
                  <td>
                    {formatCR(m.cr)} {g.cr.name}
                  </td>
                  <td>
                    {formatCVAI(m.cvai)} {g.cvai.name}
                  </td>
                  {showHCColumns && (
                    <>
                      <td>{formatHeadCircumference(hc)}</td>
                      <td>{b ? b.level : "—"}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
