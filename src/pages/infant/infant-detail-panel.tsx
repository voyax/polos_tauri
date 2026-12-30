import { useState } from "react";
import { 
  Edit, 
  Trash2, 
  Plus, 
  Calendar, 
  Phone, 
  Clock, 
  Ruler,
  TrendingUp,
  FileText,
  IdCard,
  Users,
  BedDouble,
  Baby,
  Eye,
  Thermometer,
  CalendarPlus,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader } from "@/components/ui";
import {
  useInfant,
  useMeasurementsByInfant,
  useDeleteInfant,
  useDeleteMeasurement,
  useHospitalConfig,
} from "@/hooks";
import { GradeBadge } from "@/components/common";
import { TrendCharts } from "@/components/charts";
import { MeasurementReport } from "@/components/report";
import {
  gradeAll,
  formatGestationalAge,
  formatAgeDays,
  formatCR,
  formatCVAI,
  calculateActualAgeDays,
  calculateCorrectedAgeDays,
  shouldUseCorrectedAge,
  formatHeadCircumference,
} from "@/lib/calculators";
import { formatDate } from "@/lib/utils";
import { NewMeasurementDialog } from "../measurement/new-measurement-dialog";
import { EditMeasurementDialog } from "../measurement/edit-measurement-dialog";
import { MeasurementDetailDialog } from "../measurement/measurement-detail-dialog";
import type { Measurement, Infant } from "@/types";

interface Props {
  infantId: number;
  onEdit?: () => void;
  /** 删除成功后回调（父组件清除选中状态） */
  onDeleted?: () => void;
}

export function InfantDetailPanel({ infantId, onEdit, onDeleted }: Props) {
  const { data: infant, isLoading } = useInfant(infantId);
  const { data: measurements = [] } = useMeasurementsByInfant(infantId);
  const deleteMutation = useDeleteInfant();
  // 头围测量开关：未读到设置前按关闭处理，避免闪现已隐藏的数据
  const { data: config } = useHospitalConfig();
  const showHeadCircumference = config?.headCircumferenceEnabled === true;
  
  const [showMeasurementDialog, setShowMeasurementDialog] = useState(false);
  const [editMeasurementId, setEditMeasurementId] = useState<number | null>(null);
  const [reportMeasurementId, setReportMeasurementId] = useState<number | null>(null);
  const [detailMeasurementId, setDetailMeasurementId] = useState<number | null>(null);
  const detailMeasurement = measurements.find((m) => m.id === detailMeasurementId);
  const [activeTab, setActiveTab] = useState<"records" | "trends">("records");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400">
        加载中...
      </div>
    );
  }

  if (!infant) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400">
        婴儿档案不存在
      </div>
    );
  }

  const today = new Date();
  const actualAgeDays = calculateActualAgeDays(infant.birthDate, today);
  const showCorrected = shouldUseCorrectedAge(infant.birthDate, infant.gestationalDays, today);
  const correctedAgeDays = calculateCorrectedAgeDays(infant.birthDate, infant.gestationalDays, today);

  const handleDelete = async () => {
    if (confirm(`确定要删除「${infant.name}」的档案吗？\n\n此操作将同时删除该宝宝的所有测量记录，且不可恢复。`)) {
      await deleteMutation.mutateAsync(infantId);
      onDeleted?.();
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* 基本信息卡片 */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            {/* 左侧：头像和基本信息 */}
            <div className="flex gap-4">
              {/* 头像 */}
              <div className={`w-14 h-14 rounded-full flex items-center justify-center text-xl font-medium ${
                infant.gender === "male" 
                  ? "bg-blue-50 text-blue-600" 
                  : "bg-pink-50 text-pink-600"
              }`}>
                {infant.name[0]}
              </div>
              
              {/* 信息 */}
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h2 className="text-xl font-semibold">{infant.name}</h2>
                  <span className={`text-xs px-2 py-0.5 rounded ${
                    infant.gender === "male" 
                      ? "bg-blue-50 text-blue-600" 
                      : "bg-pink-50 text-pink-600"
                  }`}>
                    {infant.gender === "male" ? "男" : "女"}
                  </span>
                </div>
                
                {/* 年龄徽章 */}
                <div className="flex gap-2">
                  <span className="text-sm px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    月龄 {formatAgeDays(actualAgeDays)}
                  </span>
                  {showCorrected && (
                    <span className="text-sm px-2 py-0.5 rounded bg-indigo-50 text-indigo-600">
                      矫正 {formatAgeDays(correctedAgeDays)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 右侧：操作按钮 */}
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onEdit}>
                <Edit className="w-4 h-4" />
                编辑
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="text-red-500 hover:bg-red-50"
                onClick={handleDelete}
              >
                <Trash2 className="w-4 h-4" />
                删除
              </Button>
            </div>
          </div>

          {/* 详细信息 */}
          <div className="grid grid-cols-3 gap-x-6 gap-y-5 mt-6 pt-6 border-t border-slate-100">
            <InfoItem
              icon={<Calendar className="w-4 h-4" />}
              label="出生日期"
              value={formatDate(infant.birthDate)}
            />
            <InfoItem
              icon={<Clock className="w-4 h-4" />}
              label="孕周"
              value={formatGestationalAge(infant.gestationalDays)}
            />
            <InfoItem
              icon={<Baby className="w-4 h-4" />}
              label="产式"
              value={infant.deliveryMode || "—"}
            />
            <InfoItem
              icon={<Thermometer className="w-4 h-4" />}
              label="是否睡过保温箱"
              value={infant.incubator || "—"}
            />
            <InfoItem
              icon={<BedDouble className="w-4 h-4" />}
              label="较多睡姿"
              value={infant.sleepPosition || "—"}
            />
            <InfoItem
              icon={<Users className="w-4 h-4" />}
              label="民族"
              value={infant.ethnicity || "—"}
            />
            <InfoItem
              icon={<IdCard className="w-4 h-4" />}
              label="ID / 病历号"
              value={infant.idNumber || "—"}
            />
            <InfoItem
              icon={<Phone className="w-4 h-4" />}
              label="联系电话"
              value={infant.phone}
            />
            <InfoItem
              icon={<CalendarPlus className="w-4 h-4" />}
              label="建档时间"
              value={formatDate(infant.createdAt)}
            />
          </div>
        </CardContent>
      </Card>

      {/* 测量记录 / 发育趋势 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-4 border-b">
          {/* Tab 切换 */}
          <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                activeTab === "records"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("records")}
            >
              <Ruler className="w-4 h-4" />
              测量记录
            </button>
            <button
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                activeTab === "trends"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("trends")}
            >
              <TrendingUp className="w-4 h-4" />
              发育趋势
            </button>
          </div>

          {/* 新增按钮 */}
          {activeTab === "records" && (
            <Button size="sm" onClick={() => setShowMeasurementDialog(true)}>
              <Plus className="w-4 h-4" />
              新增记录
            </Button>
          )}
        </CardHeader>

        <CardContent className="p-4">
          {activeTab === "records" ? (
            <MeasurementList 
              measurements={measurements} 
              infant={infant}
              showHeadCircumference={showHeadCircumference}
              onDetail={(id) => setDetailMeasurementId(id)}
              onEdit={(id) => setEditMeasurementId(id)}
              onReport={(id) => setReportMeasurementId(id)}
            />
          ) : (
            <TrendCharts
              measurements={measurements}
              gender={infant.gender}
              showHeadCircumference={showHeadCircumference}
            />
          )}
        </CardContent>
      </Card>

      {/* 新建测量弹窗 */}
      {infant && (
        <NewMeasurementDialog
          open={showMeasurementDialog}
          onOpenChange={setShowMeasurementDialog}
          infant={infant}
        />
      )}

      {/* 测量详情（只读）；编辑弹窗渲染在其后，叠在上层，保存后详情自动刷新 */}
      {infant && detailMeasurement && (
        <MeasurementDetailDialog
          infant={infant}
          measurement={detailMeasurement}
          showHeadCircumference={showHeadCircumference}
          onClose={() => setDetailMeasurementId(null)}
          onEdit={() => setEditMeasurementId(detailMeasurement.id)}
          onReport={() => {
            setDetailMeasurementId(null);
            setReportMeasurementId(detailMeasurement.id);
          }}
        />
      )}

      {/* 编辑测量弹窗 */}
      {infant && editMeasurementId && (
        <EditMeasurementDialog
          open={true}
          onOpenChange={(open) => !open && setEditMeasurementId(null)}
          measurementId={editMeasurementId}
          infant={infant}
          onSuccess={() => setEditMeasurementId(null)}
        />
      )}

      {/* 报告弹窗 */}
      {infant && reportMeasurementId && (
        <MeasurementReport
          infant={infant}
          measurements={measurements}
          measurementId={reportMeasurementId}
          onClose={() => setReportMeasurementId(null)}
          onEdit={() => setEditMeasurementId(reportMeasurementId)}
        />
      )}
    </div>
  );
}

// 信息项组件
function InfoItem({ 
  icon, 
  label, 
  value 
}: { 
  icon: React.ReactNode; 
  label: string; 
  value: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <p className="font-medium text-slate-900">{value}</p>
    </div>
  );
}

// 测量记录列表
function MeasurementList({ 
  measurements,
  infant,
  showHeadCircumference,
  onDetail,
  onEdit,
  onReport,
}: { 
  measurements: Measurement[];
  infant: Infant;
  showHeadCircumference: boolean;
  onDetail: (id: number) => void;
  onEdit: (id: number) => void;
  onReport: (id: number) => void;
}) {
  if (measurements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-slate-400">
        <Ruler className="w-12 h-12 mb-3 stroke-1" />
        <p className="text-sm">暂无测量记录</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {measurements.map((m) => (
        <MeasurementCard 
          key={m.id} 
          measurement={m} 
          infant={infant}
          showHeadCircumference={showHeadCircumference}
          onDetail={() => onDetail(m.id)}
          onEdit={() => onEdit(m.id)}
          onReport={() => onReport(m.id)}
        />
      ))}
    </div>
  );
}

const actionClass = "h-7 gap-1 px-2 text-xs font-normal text-slate-600 [&_svg]:size-3.5";

// 测量记录卡片
export function MeasurementCard({ 
  measurement, 
  infant,
  showHeadCircumference,
  onDetail,
  onEdit,
  onReport,
}: { 
  measurement: Measurement;
  infant: Infant;
  /** 是否开启头围测量；关闭时不显示头围一栏 */
  showHeadCircumference: boolean;
  onDetail: () => void;
  onEdit: () => void;
  onReport: () => void;
}) {
  const m = measurement;
  const grades = gradeAll(m);
  const deleteMutation = useDeleteMeasurement();

  const handleDelete = async () => {
    if (confirm("确定要删除这条测量记录吗？\n\n此操作不可恢复。")) {
      await deleteMutation.mutateAsync(m.id);
    }
  };

  return (
    <div
      className="p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
      onClick={onDetail}
    >
      {/* 顶部：日期和操作（点击卡片空白处 = 查看详情） */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Calendar className="w-4 h-4" />
          {formatDate(m.measureDate)}
        </div>
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="sm" className={actionClass} onClick={onDetail}>
            <Eye />
            详情
          </Button>
          <Button variant="ghost" size="sm" className={actionClass} onClick={onReport}>
            <FileText />
            报告
          </Button>
          <Button variant="ghost" size="sm" className={actionClass} onClick={onEdit}>
            <Edit />
            编辑
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50"
            onClick={handleDelete}
            title="删除"
            aria-label="删除"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      {/* 指标数据 */}
      <div className={`grid gap-4 ${showHeadCircumference ? "grid-cols-4" : "grid-cols-3"}`}>
        <div>
          <p className="text-xs text-slate-500 mb-1">颅骨指数 CR(%)</p>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700 tabular-nums">{formatCR(m.cr)}</span>
            <GradeBadge grade={grades.cr} />
          </div>
        </div>
        <div>
          <p className="text-xs text-slate-500 mb-1">斜头指数 CVAI(%)</p>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700 tabular-nums">{formatCVAI(m.cvai)}</span>
            <GradeBadge grade={grades.cvai} />
          </div>
        </div>
        {showHeadCircumference && (
          <div>
            <p className="text-xs text-slate-500 mb-1">头围 (mm)</p>
            <span
              className={`text-sm font-medium ${m.headCircumference === null ? "text-slate-400" : "text-slate-700"}`}
            >
              {formatHeadCircumference(m.headCircumference)}
            </span>
          </div>
        )}
        <div>
          <p className="text-xs text-slate-500 mb-1">
            {shouldUseCorrectedAge(infant.birthDate, infant.gestationalDays, m.measureDate) ? "矫正月龄" : "月龄"}
          </p>
          <span className="text-sm font-medium text-slate-700">
            {formatAgeDays(m.correctedAgeDays)}
          </span>
        </div>
      </div>
    </div>
  );
}

