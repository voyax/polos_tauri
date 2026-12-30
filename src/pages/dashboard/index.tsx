import { useState, useCallback, useRef, useEffect } from "react";
import { 
  Baby, 
  Ruler, 
  TrendingUp,
  CalendarDays,
  Search,
  X,
  ChevronRight,
  Plus,
  Clock,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";
import { useDashboardStats, useTodayMeasurements, useSearchInfants, useHospitalConfig } from "@/hooks";
import { GradeBadge } from "@/components/common";
import { gradeAll, formatAgeDays, formatCR, formatCVAI, formatHeadCircumference } from "@/lib/calculators";
import { formatPhone, formatDate } from "@/lib/utils";
import type { InfantSearchResult, MeasurementWithInfant } from "@/types";

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

// 首页标题：医院名称 + 今天日期；未设置医院名称时引导去设置
function PageHeader() {
  const { data: config } = useHospitalConfig();
  const name = config?.hospitalName?.trim();
  const now = new Date();
  const today = `${now.getMonth() + 1}月${now.getDate()}日 ${WEEKDAYS[now.getDay()]}`;
  return (
    <div className="flex items-baseline gap-3">
      <h1 className="text-2xl font-semibold text-slate-900">{name || "婴儿头型测量系统"}</h1>
      <span className="text-sm text-slate-500">{today}</span>
      {!name && (
        <Link to="/settings" className="ml-auto text-sm text-indigo-600 hover:text-indigo-700">
          设置医院名称 →
        </Link>
      )}
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string | number;
  description: string;
  icon: React.ReactNode;
  isLoading?: boolean;
}

function StatCard({ title, value, description, icon, isLoading }: StatCardProps) {
  return (
    <Card className="flex-1">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-slate-500">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">
          {isLoading ? "--" : value}
        </div>
        <p className="text-xs text-slate-400">{description}</p>
      </CardContent>
    </Card>
  );
}

// 搜索下拉组件
function SearchDropdown({
  keyword,
  results,
  isLoading,
  activeIndex,
  onHover,
  onSelect,
  onCreateNew,
}: {
  keyword: string;
  results: InfantSearchResult[];
  isLoading: boolean;
  /** 键盘高亮项：0..results.length-1 为结果，results.length 为「新建」 */
  activeIndex: number;
  onHover: (index: number) => void;
  onSelect: (infant: InfantSearchResult) => void;
  onCreateNew: () => void;
}) {
  if (!keyword.trim()) return null;

  return (
    <div
      className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg border border-slate-200 shadow-lg z-50 overflow-hidden"
    >
      {isLoading ? (
        <div className="p-4 text-center text-slate-500 text-sm">
          搜索中...
        </div>
      ) : (
        <>
          {results.length > 0 && (
            <div className="max-h-64 overflow-y-auto border-b border-slate-100">
              {results.map((infant, i) => (
                <button
                  key={infant.id}
                  className={`w-full flex items-center gap-3 p-3 transition-colors text-left ${
                    activeIndex === i ? "bg-slate-100" : ""
                  }`}
                  onMouseEnter={() => onHover(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onSelect(infant)}
                >
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium ${
                    infant.gender === "male" 
                      ? "bg-blue-50 text-blue-600" 
                      : "bg-pink-50 text-pink-600"
                  }`}>
                    {infant.name[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-900 truncate">{infant.name}</p>
                    <p className="text-xs text-slate-500">
                      {infant.gender === "male" ? "男" : "女"} · {formatPhone(infant.phone)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              ))}
            </div>
          )}
          
          <button
            className={`w-full flex items-center gap-3 p-4 transition-colors text-left ${
              activeIndex === results.length ? "bg-slate-100" : ""
            }`}
            onMouseEnter={() => onHover(results.length)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onCreateNew}
          >
            <div className="w-9 h-9 rounded-full bg-indigo-50 flex items-center justify-center">
              <Plus className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-slate-500">
                {results.length > 0 ? "上述都不是？" : "未找到匹配的宝宝"}
              </p>
              <p className="text-sm font-medium text-indigo-600">
                新建「{keyword}」的档案
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        </>
      )}
    </div>
  );
}

// 今日测量记录表格
function TodayRecordsTable() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useTodayMeasurements(page);
  const navigate = useNavigate();
  // 头围测量开关：关闭（或尚未读到设置）时不显示头围一列
  const { data: config } = useHospitalConfig();
  const showHeadCircumference = config?.headCircumferenceEnabled === true;
  const gridCols = showHeadCircumference
    ? "grid-cols-[1.2fr_1.5fr_1.5fr_1fr_2.2fr_2.2fr]"
    : "grid-cols-[1.2fr_1.5fr_1.5fr_2.2fr_2.2fr]";

  const handleRowClick = (record: MeasurementWithInfant) => {
    navigate(`/infant/${record.infantId}`);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-slate-500">加载中...</div>
      </div>
    );
  }

  if (!data?.data.length) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-slate-400">
        <Ruler className="w-12 h-12 mb-3 stroke-1" />
        <p className="text-lg font-medium text-slate-500">今日暂无测量记录</p>
        <p className="text-sm">搜索宝宝或新建档案后开始测量</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* 表头 */}
      {/* 表头 */}
      <div className={`grid ${gridCols} gap-4 px-4 py-2 bg-slate-50 text-sm font-medium text-slate-500 border-b`}>
        <div>录入时间</div>
        <div>姓名</div>
        <div>月龄</div>
        {showHeadCircumference && <div>头围(mm)</div>}
        <div>CR(%)</div>
        <div>CVAI(%)</div>
      </div>

      {/* 数据行 */}
      <div className="flex-1 overflow-y-auto">
        {data.data.map((record) => {
          const grades = gradeAll(record);
          return (
            <button
              key={record.id}
              className={`w-full grid ${gridCols} gap-4 px-4 py-3 hover:bg-slate-50 transition-colors text-left border-b border-slate-100 items-center`}
              onClick={() => handleRowClick(record)}
            >
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {formatDate(record.createdAt, "time")}
              </div>
              <div className="font-medium text-slate-900 truncate">
                {record.infantName}
              </div>
              <div className="text-sm text-slate-600 truncate">
                {formatAgeDays(record.correctedAgeDays)}
              </div>
              {showHeadCircumference && (
                <div
                  className={`text-sm font-medium tabular-nums ${
                    record.headCircumference === null ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {formatHeadCircumference(record.headCircumference)}
                </div>
              )}
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900 tabular-nums">{formatCR(record.cr)}</span>
                <GradeBadge grade={grades.cr} className="scale-90 origin-left" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900 tabular-nums">{formatCVAI(record.cvai)}</span>
                <GradeBadge grade={grades.cvai} className="scale-90 origin-left" />
              </div>
            </button>
          );
        })}
      </div>

      {/* 分页 */}
      {data.total > 20 && (
        <div className="flex items-center justify-between px-4 py-3 border-t">
          <span className="text-sm text-slate-500">
            共 {data.total} 条记录
          </span>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="sm"
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
            >
              上一页
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              disabled={page * 20 >= data.total}
              onClick={() => setPage(p => p + 1)}
            >
              下一页
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const { data: stats, isLoading } = useDashboardStats();
  const { data: results = [], isLoading: isSearching } = useSearchInfants(keyword);

  // 结果变化时默认高亮第一项（回车即打开）
  useEffect(() => setActiveIndex(0), [keyword, results.length]);

  // 点击搜索框外部时收起下拉
  useEffect(() => {
    if (!showDropdown) return;
    const handle = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) setShowDropdown(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [showDropdown]);

  const handleSelect = useCallback((infant: InfantSearchResult) => {
    setKeyword("");
    setShowDropdown(false);
    navigate(`/infant/${infant.id}`);
  }, [navigate]);

  const handleCreateNew = useCallback(() => {
    const query = keyword.trim();
    setKeyword("");
    setShowDropdown(false);
    // 判断是手机号还是姓名
    const isPhone = /^\d+$/.test(query);
    navigate(`/infant?create=true&${isPhone ? "phone" : "name"}=${encodeURIComponent(query)}`);
  }, [keyword, navigate]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (showDropdown && keyword) setShowDropdown(false);
      else setKeyword("");
      return;
    }
    if (!keyword.trim() || isSearching) return;
    const last = results.length; // 「新建」项
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setShowDropdown(true);
      setActiveIndex((i) => (e.key === "ArrowDown" ? (i >= last ? 0 : i + 1) : i <= 0 ? last : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex < results.length) handleSelect(results[activeIndex]);
      else handleCreateNew();
    }
  };

  return (
    <div className="flex flex-col gap-6 p-6 h-full">
      <PageHeader />

      {/* 搜索栏 */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1" ref={searchBoxRef}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="搜索宝宝姓名、手机号或病历号"
            value={keyword}
            autoFocus
            onChange={(e) => {
              setKeyword(e.target.value);
              setShowDropdown(true);
            }}
            onFocus={() => keyword && setShowDropdown(true)}
            onKeyDown={handleSearchKeyDown}
            className="pl-10 pr-10"
          />
          {keyword && (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              onClick={() => {
                setKeyword("");
                setShowDropdown(false);
              }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {showDropdown && (
            <SearchDropdown
              keyword={keyword}
              results={results}
              isLoading={isSearching}
              activeIndex={activeIndex}
              onHover={setActiveIndex}
              onSelect={handleSelect}
              onCreateNew={handleCreateNew}
            />
          )}
        </div>
        <Button onClick={() => navigate("/infant?create=true")}>
          <Plus className="h-4 w-4" />
          新建档案
        </Button>
      </div>

      {/* 统计卡片 */}
      <div className="flex gap-4">
        <StatCard
          title="今日测量"
          value={stats?.todayMeasurements ?? 0}
          description="今日完成测量"
          icon={<Ruler className="h-4 w-4 text-indigo-500" />}
          isLoading={isLoading}
        />
        <StatCard
          title="本周测量"
          value={stats?.weekMeasurements ?? 0}
          description="本周累计"
          icon={<CalendarDays className="h-4 w-4 text-blue-500" />}
          isLoading={isLoading}
        />
        <StatCard
          title="总档案数"
          value={stats?.totalInfants ?? 0}
          description="已建档宝宝"
          icon={<Baby className="h-4 w-4 text-green-500" />}
          isLoading={isLoading}
        />
      </div>

      {/* 今日测量记录 */}
      <Card className="flex-1 flex flex-col overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between py-3 border-b">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-slate-500" />
            今日测量记录
          </CardTitle>
        </CardHeader>
        <div className="flex-1 overflow-hidden">
          <TodayRecordsTable />
        </div>
      </Card>
    </div>
  );
}
