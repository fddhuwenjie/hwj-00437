import type { Product, ProcessRecord, InspectionReport, Alert } from '../types.js'

export interface Store {
  products: Product[]
  processRecords: ProcessRecord[]
  inspectionReports: InspectionReport[]
  alerts: Alert[]
}

export const store: Store = {
  products: [],
  processRecords: [],
  inspectionReports: [],
  alerts: [],
}

export function getProducts(): Product[] {
  return store.products
}

export function getProductByBatch(batchNumber: string): Product | undefined {
  return store.products.find(p => p.batchNumber === batchNumber)
}

export function addProduct(product: Product): void {
  store.products.push(product)
}

export function updateProduct(batchNumber: string, updates: Partial<Product>): Product | undefined {
  const index = store.products.findIndex(p => p.batchNumber === batchNumber)
  if (index !== -1) {
    store.products[index] = { ...store.products[index], ...updates }
    return store.products[index]
  }
  return undefined
}

export function getProcessRecords(batchNumber: string): ProcessRecord[] {
  return store.processRecords
    .filter(r => r.batchNumber === batchNumber)
    .sort((a, b) => new Date(a.operateTime).getTime() - new Date(b.operateTime).getTime())
}

export function getLatestRecord(batchNumber: string): ProcessRecord | undefined {
  const records = getProcessRecords(batchNumber)
  return records.length > 0 ? records[records.length - 1] : undefined
}

export function addProcessRecord(record: ProcessRecord): void {
  store.processRecords.push(record)
}

export function getInspectionReports(): InspectionReport[] {
  return store.inspectionReports
}

export function getInspectionReport(batchNumber: string): InspectionReport | undefined {
  return store.inspectionReports.find(r => r.batchNumber === batchNumber)
}

export function addInspectionReport(report: InspectionReport): void {
  store.inspectionReports.push(report)
}

export function getAlerts(): Alert[] {
  return store.alerts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export function addAlert(alert: Alert): void {
  store.alerts.push(alert)
}

export function markAlertAsRead(id: string): boolean {
  const alert = store.alerts.find(a => a.id === id)
  if (alert) {
    alert.isRead = true
    return true
  }
  return false
}
