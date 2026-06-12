import type { Product, ProcessRecord, InspectionReport, Alert, TraceCode, TemperatureRecord, RecallNotification, OriginGroup } from '../types.js'

export interface Store {
  products: Product[]
  processRecords: ProcessRecord[]
  inspectionReports: InspectionReport[]
  alerts: Alert[]
  traceCodes: TraceCode[]
  temperatureRecords: TemperatureRecord[]
  recallNotifications: RecallNotification[]
  originGroups: OriginGroup[]
}

export const store: Store = {
  products: [],
  processRecords: [],
  inspectionReports: [],
  alerts: [],
  traceCodes: [],
  temperatureRecords: [],
  recallNotifications: [],
  originGroups: [],
}

export function getProducts(): Product[] {
  return store.products
}

export function getProductByBatch(batchNumber: string): Product | undefined {
  return store.products.find(p => p.batchNumber === batchNumber)
}

export function getProductById(id: string): Product | undefined {
  return store.products.find(p => p.id === id)
}

export function getProductByIdOrBatch(idOrBatch: string): Product | undefined {
  return store.products.find(p => p.id === idOrBatch || p.batchNumber === idOrBatch)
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

export function getTraceCodes(): TraceCode[] {
  return store.traceCodes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export function getTraceCodeByBatch(batchNumber: string): TraceCode | undefined {
  return store.traceCodes.find(t => t.batchNumber === batchNumber)
}

export function addTraceCode(traceCode: TraceCode): void {
  store.traceCodes.push(traceCode)
}

export function getTemperatureRecords(batchNumber: string): TemperatureRecord[] {
  return store.temperatureRecords
    .filter(t => t.batchNumber === batchNumber)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
}

export function addTemperatureRecord(record: TemperatureRecord): void {
  store.temperatureRecords.push(record)
}

export function hasAbnormalTemperature(batchNumber: string): boolean {
  return store.temperatureRecords.some(t => t.batchNumber === batchNumber && t.isAbnormal)
}

export function getRecallNotifications(batchNumber?: string): RecallNotification[] {
  let notifications = store.recallNotifications
  if (batchNumber) {
    notifications = notifications.filter(n => n.recallBatchNumber === batchNumber)
  }
  return notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export function addRecallNotification(notification: RecallNotification): void {
  store.recallNotifications.push(notification)
}

export function confirmRecallNotification(id: string): boolean {
  const notification = store.recallNotifications.find(n => n.id === id)
  if (notification) {
    notification.status = 'confirmed'
    notification.confirmedAt = new Date().toISOString()
    return true
  }
  return false
}

export function getOriginGroups(): OriginGroup[] {
  return store.originGroups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export function getOriginGroup(id: string): OriginGroup | undefined {
  return store.originGroups.find(g => g.id === id)
}

export function getOriginGroupByBatch(batchNumber: string): OriginGroup | undefined {
  return store.originGroups.find(g => g.batchNumbers.includes(batchNumber))
}

export function addOriginGroup(group: OriginGroup): void {
  store.originGroups.push(group)
}

export function addBatchToOriginGroup(groupId: string, batchNumber: string): boolean {
  const group = store.originGroups.find(g => g.id === groupId)
  if (group && !group.batchNumbers.includes(batchNumber)) {
    group.batchNumbers.push(batchNumber)
    return true
  }
  return false
}

export function findOrCreateOriginGroup(farmName: string, harvestDate: string): OriginGroup {
  const existing = store.originGroups.find(g => g.farmName === farmName && g.harvestDate === harvestDate)
  if (existing) return existing

  const group: OriginGroup = {
    id: Date.now().toString(36) + Math.random().toString(36).substring(2, 9),
    groupName: `${farmName}-${harvestDate}`,
    farmName,
    harvestDate,
    batchNumbers: [],
    createdAt: new Date().toISOString(),
  }
  store.originGroups.push(group)
  return group
}
