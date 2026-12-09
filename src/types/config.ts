// 医院配置类型定义

export const DEFAULT_REPORT_TITLE = "小儿头型测量报告";

export interface HospitalConfig {
  id: number;
  hospitalName: string;
  /** 报告标题，默认「小儿头型测量报告」 */
  reportTitle: string;
  /** 最近一次使用的检测人员 */
  lastExaminer?: string;
  logoPath?: string;
  updatedAt: string;
}

export interface HospitalConfigFormData {
  hospitalName: string;
  reportTitle: string;
  logoPath?: string;
}

// Dashboard 统计数据
export interface DashboardStats {
  today: PeriodStats;
  yesterday: PeriodStats;
  thisMonth: PeriodStats;
  lastMonth: PeriodStats;
}

export interface PeriodStats {
  infantCount: number;      // 新增婴儿数
  measurementCount: number; // 新增测量记录数
}
