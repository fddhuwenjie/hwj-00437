export type ProductCategory = '西红柿' | '草莓' | '大米' | '黄瓜' | '苹果' | '白菜' | '胡萝卜' | '葡萄'

export type FarmingMethod = '有机' | '绿色' | '常规'

export type ProcessStage = '种植' | '采收' | '检测' | '包装' | '运输' | '入库' | '上架'

export const PROCESS_STAGES: ProcessStage[] = ['种植', '采收', '检测', '包装', '运输', '入库', '上架']

export const CATEGORY_ABBREVIATION: Record<ProductCategory, string> = {
  '西红柿': 'XHS',
  '草莓': 'CM',
  '大米': 'DM',
  '黄瓜': 'HG',
  '苹果': 'PG',
  '白菜': 'BC',
  '胡萝卜': 'HLB',
  '葡萄': 'PT',
}

export const TEMPERATURE_THRESHOLDS: Record<ProductCategory, { min: number; max: number }> = {
  '西红柿': { min: 10, max: 15 },
  '草莓': { min: 2, max: 8 },
  '大米': { min: 10, max: 25 },
  '黄瓜': { min: 8, max: 13 },
  '苹果': { min: 0, max: 10 },
  '白菜': { min: 0, max: 5 },
  '胡萝卜': { min: 0, max: 8 },
  '葡萄': { min: 0, max: 5 },
}

export interface Product {
  id: string
  batchNumber: string
  name: string
  category: ProductCategory
  farmName: string
  farmAddress: string
  farmingMethod: FarmingMethod
  sowDate: string
  harvestDate: string
  shelfLifeDays: number
  quantity: number
  unit: string
  manager: string
  managerPhone: string
  description?: string
  createdAt: string
  isBlocked: boolean
  blockReason?: string
  isRecalled: boolean
  recallReason?: string
  recallDate?: string
  traceCode?: string
  hasColdChainAbnormal?: boolean
  originGroupId?: string
}

export interface ProcessRecord {
  id: string
  batchNumber: string
  stage: ProcessStage
  operateTime: string
  operator: string
  location: string
  photoUrl?: string
  remarks?: string
  temperature?: number
  previousHash: string
  hash: string
}

export interface InspectionItem {
  name: string
  category: '农残' | '重金属' | '微生物'
  value: number | string
  standard: string
  unit: string
  isQualified: boolean
}

export interface InspectionReport {
  id: string
  batchNumber: string
  agency: string
  inspector: string
  inspectDate: string
  items: InspectionItem[]
  overallQualified: boolean
  reportUrl?: string
}

export type AlertType = 'temperature' | 'shelfLife' | 'recall' | 'quality'

export type AlertLevel = 'info' | 'warning' | 'danger'

export interface Alert {
  id: string
  type: AlertType
  level: AlertLevel
  batchNumber: string
  title: string
  message: string
  createdAt: string
  isRead: boolean
  relatedStage?: ProcessStage
}

export interface TraceCode {
  id: string
  code: string
  batchNumber: string
  createdAt: string
}

export interface TemperatureRecord {
  id: string
  batchNumber: string
  timestamp: string
  temperature: number
  latitude?: number
  longitude?: number
  deviceId: string
  isAbnormal: boolean
}

export interface RecallNotification {
  id: string
  recallBatchNumber: string
  type: 'warehouse' | 'store'
  name: string
  location: string
  status: 'pending' | 'confirmed'
  confirmedAt?: string
  createdAt: string
}

export interface OriginGroup {
  id: string
  groupName: string
  farmName: string
  harvestDate: string
  batchNumbers: string[]
  createdAt: string
}

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
}
