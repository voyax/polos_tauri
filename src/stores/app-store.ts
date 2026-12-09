// 全局状态管理 - Zustand Store

import { create } from "zustand";
import type { Infant } from "@/types";

// 应用导航状态
interface AppState {
  // 当前选中的婴儿
  selectedInfant: Infant | null;
  setSelectedInfant: (infant: Infant | null) => void;
  
  // 最近查看的宝宝（从导航回到「宝宝档案」时直接打开）
  lastInfantId: number | null;
  setLastInfantId: (id: number | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  selectedInfant: null,
  setSelectedInfant: (infant) => set({ selectedInfant: infant }),
  
  lastInfantId: null,
  setLastInfantId: (id) => set({ lastInfantId: id }),
}));

// 搜索状态
interface SearchState {
  keyword: string;
  setKeyword: (keyword: string) => void;
  clearKeyword: () => void;
}

export const useSearchStore = create<SearchState>((set) => ({
  keyword: "",
  setKeyword: (keyword) => set({ keyword }),
  clearKeyword: () => set({ keyword: "" }),
}));
