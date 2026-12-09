import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { 
  Search, 
  Plus, 
  Baby, 
  ChevronRight,
} from "lucide-react";
import { Button, Input } from "@/components/ui";
import { useSearchInfants } from "@/hooks";
import { InfantFormDialog } from "./infant-form-dialog";
import { InfantDetailPanel } from "./infant-detail-panel";
import { calculateActualAgeDays, formatAgeDays } from "@/lib/calculators";
import type { InfantSearchResult } from "@/types";
import { useAppStore } from "@/stores";
import { INFANT_LIST_LIMIT } from "@/lib/database";

export function InfantListPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const setLastInfantId = useAppStore((s) => s.setLastInfantId);

  const [keyword, setKeyword] = useState("");
  // 选中的宝宝只由 URL 决定（/infant/:id），避免地址和页面不一致
  const parsedId = id ? parseInt(id, 10) : NaN;
  const selectedId = Number.isFinite(parsedId) ? parsedId : null;
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  
  // 获取列表数据
  const { data: infants = [], isLoading } = useSearchInfants(keyword);
  
  // 根据 URL 参数决定是否打开创建对话框
  useEffect(() => {
    if (searchParams.get("create") === "true") {
      setShowCreateDialog(true);
    }
  }, [searchParams]);

  // 记住最近查看的宝宝：从导航回到「宝宝档案」时直接打开
  useEffect(() => {
    if (selectedId) setLastInfantId(selectedId);
  }, [selectedId, setLastInfantId]);

  const handleSelect = useCallback((infant: InfantSearchResult) => {
    navigate(`/infant/${infant.id}`);
  }, [navigate]);

  // 关闭新建弹窗时去掉地址里的 create/name/phone 参数，避免刷新或返回时再次弹出
  const handleCreateDialogChange = useCallback((open: boolean) => {
    setShowCreateDialog(open);
    if (!open && searchParams.has("create")) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleCreate = useCallback(() => {
    setShowCreateDialog(true);
  }, []);

  const handleDeleted = useCallback(() => {
    setLastInfantId(null);
    setEditId(null);
    navigate("/infant", { replace: true });
  }, [navigate, setLastInfantId]);

  const handleCreated = useCallback((newId: number) => {
    setShowCreateDialog(false);
    navigate(`/infant/${newId}`, { replace: searchParams.has("create") });
  }, [navigate, searchParams]);

  return (
    <div className="flex h-full">
      {/* 左侧：婴儿列表 */}
      <div className="w-80 border-r border-slate-200 bg-white flex flex-col">
        {/* 搜索栏 */}
        <div className="p-4 border-b border-slate-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="搜索姓名、手机号或病历号"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* 新建按钮 */}
        <div className="px-4 py-2">
          <Button className="w-full" onClick={handleCreate}>
            <Plus className="h-4 w-4" />
            新建档案
          </Button>
        </div>

        {/* 婴儿列表 */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-400">
              加载中...
            </div>
          ) : infants.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <Baby className="w-12 h-12 mb-3 stroke-1" />
              <p className="text-sm">暂无婴儿档案</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {infants.map((infant) => (
                <InfantListItem
                  key={infant.id}
                  infant={infant}
                  isSelected={selectedId === infant.id}
                  onClick={() => handleSelect(infant)}
                />
              ))}
              {infants.length >= INFANT_LIST_LIMIT && (
                <p className="px-4 py-3 text-xs text-slate-400 text-center">
                  仅显示最近 {INFANT_LIST_LIMIT} 位，搜索可查找其他宝宝
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 右侧：详情面板 */}
      <div className="flex-1 overflow-y-auto bg-slate-50">
        {selectedId ? (
          <InfantDetailPanel 
            key={selectedId}
            infantId={selectedId} 
            onEdit={() => setEditId(selectedId)}
            onDeleted={handleDeleted}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
            <Baby className="w-16 h-16 mb-4 stroke-1" />
            <p className="text-lg font-medium text-slate-500">选择左侧宝宝查看详情</p>
            <p className="text-sm">或点击"新建档案"添加宝宝</p>
          </div>
        )}
      </div>

      {/* 创建弹窗 */}
      <InfantFormDialog
        open={showCreateDialog}
        onOpenChange={handleCreateDialogChange}
        prefillPhone={searchParams.get("phone") ?? undefined}
        prefillName={searchParams.get("name") ?? undefined}
        onSuccess={handleCreated}
      />

      {/* 编辑弹窗 */}
      {editId && (
        <InfantFormDialog
          open={true}
          onOpenChange={(open) => !open && setEditId(null)}
          editId={editId}
          onSuccess={() => setEditId(null)}
        />
      )}
    </div>
  );
}

// 婴儿列表项组件
function InfantListItem({
  infant,
  isSelected,
  onClick,
}: {
  infant: InfantSearchResult;
  isSelected: boolean;
  onClick: () => void;
}) {
  const ageLabel = formatAgeDays(calculateActualAgeDays(infant.birthDate, new Date()));
  
  return (
    <button
      className={`w-full flex items-center gap-3 p-3 text-left transition-colors ${
        isSelected 
          ? "bg-indigo-50 border-l-2 border-indigo-500" 
          : "hover:bg-slate-50 border-l-2 border-transparent"
      }`}
      onClick={onClick}
    >
      {/* 头像 */}
      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium ${
        infant.gender === "male" 
          ? "bg-blue-50 text-blue-600" 
          : "bg-pink-50 text-pink-600"
      }`}>
        {infant.name[0]}
      </div>
      
      {/* 信息 */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-900 truncate">{infant.name}</span>
          <span className={`text-xs px-1.5 py-0.5 rounded ${
            infant.gender === "male" 
              ? "bg-blue-50 text-blue-600" 
              : "bg-pink-50 text-pink-600"
          }`}>
            {infant.gender === "male" ? "男" : "女"}
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-0.5">
          {ageLabel} · {infant.measurementCount}次测量
          {infant.phone ? ` · 尾号${infant.phone.slice(-4)}` : ""}
        </p>
      </div>

      <ChevronRight className="w-4 h-4 text-slate-300" />
    </button>
  );
}
