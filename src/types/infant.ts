// 婴儿信息类型定义

/** 较多睡姿 */
export const SLEEP_POSITION_OPTIONS = ["仰睡", "左侧睡", "右侧睡", "左右侧睡", "趴睡", "其他"] as const;
/** 是否睡过保温箱 */
export const INCUBATOR_OPTIONS = ["是", "否", "未知"] as const;
/** 产式 */
export const DELIVERY_MODE_OPTIONS = ["顺产", "剖宫产", "其他"] as const;
/** 民族默认建议值 */
export const DEFAULT_ETHNICITY = "汉族";

export interface Infant {
  id: number;
  name: string;
  gender: "male" | "female";
  birthDate: string; // yyyy-MM-dd
  gestationalDays: number; // 孕期总天数
  phone: string;
  idNumber?: string; // ID / 病历号
  ethnicity?: string; // 民族
  sleepPosition?: string; // 较多睡姿
  incubator?: string; // 是否睡过保温箱
  deliveryMode?: string; // 产式
  createdAt: string;
  updatedAt: string;
}

export interface InfantFormData {
  name: string;
  gender: "male" | "female";
  birthDate: string;
  gestationalWeeks: number; // 孕周
  gestationalDays: number; // 孕天
  phone: string;
  idNumber?: string;
  ethnicity?: string;
  sleepPosition?: string;
  incubator?: string;
  deliveryMode?: string;
}

export interface InfantSearchResult {
  id: number;
  name: string;
  gender: "male" | "female";
  birthDate: string;
  phone: string;
  lastMeasureDate?: string;
  measurementCount: number;
}

// 性别显示名称
export const GENDER_LABELS: Record<Infant["gender"], string> = {
  male: "男",
  female: "女",
};
