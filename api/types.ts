export type ProductCategory = '西红柿' | '草莓' | '大米' | '黄瓜' | '苹果' | '白菜' | '胡萝卜' | '葡萄'

export type FarmingMethod = '有机' | '绿色' | '常规'

export type ProcessStage = '种植' | '采收' | '检测' | '包装' | '运输' | '入库' | '上架'

export const PROCESS_STAGES: ProcessStage[] = ['种植', '采收', '检测', '包装', '运输', '入库', '上架']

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

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
}
