import { useState, useRef, useEffect } from "react";
import { Building2, Upload, Save, Check, RotateCcw, Download } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getHospitalConfig, updateHospitalConfig, getSystemStats } from "@/lib/database";
import { DEFAULT_REPORT_TITLE } from "@/types";
import appLogo from "@/assets/app-logo.png";
import { exportAllData } from "@/lib/export/export-data";

export function SettingsPage() {
  const queryClient = useQueryClient();
  const [hospitalName, setHospitalName] = useState("");
  const [reportTitle, setReportTitle] = useState(DEFAULT_REPORT_TITLE);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 获取配置
  const { data: config, isLoading } = useQuery({
    queryKey: ["hospitalConfig"],
    queryFn: getHospitalConfig,
  });

  // 更新 Mutation
  const updateMutation = useMutation({
    mutationFn: updateHospitalConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hospitalConfig"] });
    },
  });

  // 加载现有配置（只跟随这三项的已保存值：切换头围测量开关会重新读取配置，不应清掉尚未保存的输入）
  const savedName = config?.hospitalName;
  const savedTitle = config?.reportTitle;
  const savedLogo = config?.logoPath;
  const configLoaded = !!config;
  useEffect(() => {
    if (configLoaded) {
      setHospitalName(savedName || "");
      setReportTitle(savedTitle || DEFAULT_REPORT_TITLE);
      setLogoPath(savedLogo || null);
    }
  }, [configLoaded, savedName, savedTitle, savedLogo]);

  const handleLogoSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // 创建预览 URL
      const url = URL.createObjectURL(file);
      setLogoPreview(url);
      
      // 将文件转换为 base64 存储
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setLogoPath(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateMutation.mutateAsync({
        hospitalName: hospitalName.trim(),
        reportTitle: reportTitle.trim() || DEFAULT_REPORT_TITLE,
        logoPath: logoPath || null, // null = 清除自定义 Logo，恢复默认
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (error) {
      console.error("保存失败:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (config) {
      setHospitalName(config.hospitalName || "");
      setReportTitle(config.reportTitle || DEFAULT_REPORT_TITLE);
      setLogoPath(config.logoPath || null);
      setLogoPreview(null);
    }
  };

  const hasChanges = config && (
    hospitalName !== (config.hospitalName || "") ||
    reportTitle !== (config.reportTitle || DEFAULT_REPORT_TITLE) ||
    logoPath !== (config.logoPath || null)
  );

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center">
        <p className="text-slate-400">加载中...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-semibold mb-6">系统设置</h1>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="w-5 h-5 text-slate-500" />
            医院信息
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* 医院名称 */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">医院名称（报告抬头）</label>
            <Input
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              placeholder="请输入医院名称"
            />
            <p className="text-xs text-slate-400">
              显示在测量报告顶部第一行
            </p>
          </div>

          {/* 报告标题 */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">报告标题</label>
            <Input
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder={DEFAULT_REPORT_TITLE}
            />
            <p className="text-xs text-slate-400">
              留空则使用默认标题「{DEFAULT_REPORT_TITLE}」
            </p>
          </div>

          {/* 医院 Logo */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">医院 Logo</label>
            
            <div className="flex items-start gap-4">
              {/* Logo 预览 */}
              <div className="w-24 h-24 border-2 border-dashed border-slate-200 rounded-lg flex items-center justify-center overflow-hidden bg-slate-50">
                <img
                  src={logoPreview || logoPath || appLogo}
                  alt="医院 Logo"
                  className="w-full h-full object-contain"
                />
              </div>

              {/* 上传按钮 */}
              <div className="flex-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoSelect}
                  className="hidden"
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-4 h-4" />
                    选择图片
                  </Button>
                  {(logoPreview || logoPath) && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setLogoPath(null);
                        setLogoPreview(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                    >
                      恢复默认
                    </Button>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  用于左上角和报告抬头（未上传时左上角用默认图标），建议 200×200px
                </p>
              </div>
            </div>
          </div>

          {/* 保存按钮 */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            {hasChanges && (
              <Button
                variant="outline"
                onClick={handleReset}
              >
                <RotateCcw className="w-4 h-4" />
                重置
              </Button>
            )}
            <Button
              onClick={handleSave}
              disabled={isSaving || !hasChanges}
            >
              {saveSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  已保存
                </>
              ) : isSaving ? (
                "保存中..."
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  保存设置
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 测量项目 */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">测量项目</CardTitle>
        </CardHeader>
        <CardContent>
          {config && <HeadCircumferenceSetting enabled={config.headCircumferenceEnabled} />}
        </CardContent>
      </Card>

      {/* 数据统计 */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">数据</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataStats />
          <DataExport />
        </CardContent>
      </Card>

      {/* 关于信息 */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">关于</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-slate-600 space-y-1">
            <p><span className="text-slate-400">应用版本:</span> 0.1.0</p>
            <p><span className="text-slate-400">作者:</span> voya</p>
            <p><span className="text-slate-400">邮箱:</span> <a href="mailto:hi@melolib.com" className="text-indigo-600 hover:underline">hi@melolib.com</a></p>
            <p className="text-xs text-slate-400 pt-2">© {new Date().getFullYear()} voya. All rights reserved.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// 头围测量开关：切换后立即保存，不经过「保存设置」按钮
function HeadCircumferenceSetting({ enabled }: { enabled: boolean }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (next: boolean) => updateHospitalConfig({ headCircumferenceEnabled: next }),
    onMutate: () => setError(null),
    // 等配置重新读取完成后才结束，期间开关保持禁用，显示的始终是已保存的状态
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["hospitalConfig"] }),
    onError: (e) => {
      console.error("保存头围测量设置失败:", e);
      setError(`保存失败：${e instanceof Error ? e.message : String(e)}`);
    },
  });

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-700">头围测量</p>
        <p className="text-xs text-slate-400 mt-1">
          关闭后，录入、首页、档案和新生成的报告（包括重打历史记录）不再显示头围数值和头围生长曲线，
          新建记录不录入头围，导出的表格不含头围列。已有数据会保留，重新开启即可查看。切换后立即生效。
        </p>
        {error && <p className="text-xs text-red-600 mt-2 break-all">{error}</p>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-xs text-slate-500">{enabled ? "已开启" : "已关闭"}</span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="头围测量"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(!enabled)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-60 ${
            enabled ? "bg-indigo-600" : "bg-slate-300"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              enabled ? "translate-x-[22px]" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
    </div>
  );
}

// 数据统计组件
function DataStats() {
  const { data: stats, isLoading, isError } = useQuery({
    queryKey: ["systemStats"],
    queryFn: getSystemStats,
  });

  if (isLoading) {
    return <div className="text-slate-400 text-sm">加载中...</div>;
  }

  // 处理错误或无数据情况（如浏览器环境下 Tauri 插件不可用）
  const displayStats = stats || { totalInfants: 0, totalMeasurements: 0 };

  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="p-4 bg-slate-50 rounded-lg">
        <p className="text-xs text-slate-500 mb-1">总档案数</p>
        <p className="text-2xl font-semibold text-slate-900">
          {isError ? "--" : displayStats.totalInfants}
        </p>
      </div>
      <div className="p-4 bg-slate-50 rounded-lg">
        <p className="text-xs text-slate-500 mb-1">总测量记录</p>
        <p className="text-2xl font-semibold text-slate-900">
          {isError ? "--" : displayStats.totalMeasurements}
        </p>
      </div>
    </div>
  );
}


// 数据导出：全部婴儿档案和测量记录 → Excel
function DataExport() {
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "busy" }
    | { kind: "done"; text: string }
    | { kind: "error"; text: string }
  >({ kind: "idle" });

  const handleExport = async () => {
    setState({ kind: "busy" });
    try {
      const result = await exportAllData();
      if (result.status === "cancelled") {
        setState({ kind: "idle" });
        return;
      }
      setState({
        kind: "done",
        text: `已导出 ${result.infants} 个档案、${result.measurements} 条测量记录到 ${result.path}`,
      });
    } catch (error) {
      console.error("导出失败:", error);
      setState({ kind: "error", text: `导出失败：${error instanceof Error ? error.message : String(error)}` });
    }
  };

  return (
    <div className="flex items-start justify-between gap-4 pt-4 border-t border-slate-100">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-700">导出数据</p>
        <p className="text-xs text-slate-400 mt-1">
          导出全部婴儿档案和测量记录为 Excel 表格（.xlsx），含测量值、评估结果和建议
        </p>
        {state.kind === "done" && <p className="text-xs text-emerald-600 mt-2 break-all">{state.text}</p>}
        {state.kind === "error" && <p className="text-xs text-red-600 mt-2 break-all">{state.text}</p>}
      </div>
      <Button variant="outline" onClick={handleExport} disabled={state.kind === "busy"} className="shrink-0">
        <Download className="w-4 h-4" />
        {state.kind === "busy" ? "导出中..." : "导出 Excel"}
      </Button>
    </div>
  );
}
