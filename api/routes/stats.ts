import { Router, type Request, type Response } from 'express'
import {
  getProducts,
  getProcessRecords,
  getInspectionReports,
  getAlerts,
} from '../store/index.js'
import type { ApiResponse, PROCESS_STAGES as _PROCESS_STAGES } from '../types.js'
import { PROCESS_STAGES } from '../types.js'

const router = Router()

router.get('/overview', (req: Request, res: Response<ApiResponse>) => {
  const products = getProducts()
  const reports = getInspectionReports()
  const alerts = getAlerts()

  const totalBatches = products.length
  const inStockBatches = products.filter(p => {
    const records = getProcessRecords(p.batchNumber)
    return records.some(r => r.stage === '入库') && !records.some(r => r.stage === '上架')
  }).length

  const qualifiedReports = reports.filter(r => r.overallQualified)
  const passRate = reports.length > 0 ? Math.round((qualifiedReports.length / reports.length) * 100) : 0

  let totalDays = 0
  let count = 0
  products.forEach(p => {
    const records = getProcessRecords(p.batchNumber)
    const harvest = records.find(r => r.stage === '采收')
    const shelf = records.find(r => r.stage === '上架')
    if (harvest && shelf) {
      const days = Math.ceil((new Date(shelf.operateTime).getTime() - new Date(harvest.operateTime).getTime()) / (24 * 60 * 60 * 1000))
      totalDays += days
      count++
    }
  })
  const avgHarvestToShelf = count > 0 ? Math.round((totalDays / count) * 10) / 10 : 0

  const recentAlerts = alerts.slice(0, 10)
  const unreadCount = alerts.filter(a => !a.isRead).length

  res.json({
    success: true,
    data: {
      totalBatches,
      inStockBatches,
      passRate,
      avgHarvestToShelf,
      recentAlerts,
      unreadCount,
      blockedCount: products.filter(p => p.isBlocked).length,
      recalledCount: products.filter(p => p.isRecalled).length,
    }
  })
})

router.get('/by-category', (req: Request, res: Response<ApiResponse>) => {
  const products = getProducts()
  const categoryMap: Record<string, number> = {}

  products.forEach(p => {
    categoryMap[p.category] = (categoryMap[p.category] || 0) + 1
  })

  const result = Object.entries(categoryMap).map(([name, count]) => ({ name, count }))
  res.json({ success: true, data: result })
})

router.get('/by-farm', (req: Request, res: Response<ApiResponse>) => {
  const products = getProducts()
  const farmMap: Record<string, { count: number; quantity: number }> = {}

  products.forEach(p => {
    if (!farmMap[p.farmName]) {
      farmMap[p.farmName] = { count: 0, quantity: 0 }
    }
    farmMap[p.farmName].count++
    farmMap[p.farmName].quantity += p.quantity
  })

  const result = Object.entries(farmMap).map(([name, data]) => ({
    name,
    count: data.count,
    quantity: data.quantity,
  }))
  res.json({ success: true, data: result })
})

router.get('/pass-rate-trend', (req: Request, res: Response<ApiResponse>) => {
  const reports = getInspectionReports()
  const monthMap: Record<string, { total: number; passed: number }> = {}

  reports.forEach(r => {
    const month = r.inspectDate.substring(0, 7)
    if (!monthMap[month]) {
      monthMap[month] = { total: 0, passed: 0 }
    }
    monthMap[month].total++
    if (r.overallQualified) {
      monthMap[month].passed++
    }
  })

  const result = Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({
      month,
      total: data.total,
      passed: data.passed,
      rate: data.total > 0 ? Math.round((data.passed / data.total) * 100) : 0,
    }))

  res.json({ success: true, data: result })
})

router.get('/stage-progress', (req: Request, res: Response<ApiResponse>) => {
  const products = getProducts()
  const stageCounts: Record<string, number> = {}
  PROCESS_STAGES.forEach(s => stageCounts[s] = 0)

  products.forEach(p => {
    const records = getProcessRecords(p.batchNumber)
    if (records.length > 0) {
      const latest = records[records.length - 1]
      stageCounts[latest.stage] = (stageCounts[latest.stage] || 0) + 1
    }
  })

  const result = PROCESS_STAGES.map(stage => ({
    stage,
    count: stageCounts[stage] || 0,
  }))

  res.json({ success: true, data: result })
})

router.get('/monthly-report', (req: Request, res: Response<ApiResponse>) => {
  const { month } = req.query
  const targetMonth = month as string || new Date().toISOString().substring(0, 7)

  const products = getProducts().filter(p => p.createdAt.startsWith(targetMonth))
  const reports = getInspectionReports().filter(r => r.inspectDate.startsWith(targetMonth))
  const alerts = getAlerts().filter(a => a.createdAt.startsWith(targetMonth))

  const qualifiedReports = reports.filter(r => r.overallQualified)

  let totalDays = 0
  let count = 0
  products.forEach(p => {
    const records = getProcessRecords(p.batchNumber)
    const harvest = records.find(r => r.stage === '采收')
    const shelf = records.find(r => r.stage === '上架')
    if (harvest && shelf) {
      const days = Math.ceil((new Date(shelf.operateTime).getTime() - new Date(harvest.operateTime).getTime()) / (24 * 60 * 60 * 1000))
      totalDays += days
      count++
    }
  })

  const report = {
    month: targetMonth,
    generatedAt: new Date().toISOString(),
    summary: {
      newBatches: products.length,
      totalQuantity: products.reduce((sum, p) => sum + p.quantity, 0),
      inspections: reports.length,
      passRate: reports.length > 0 ? Math.round((qualifiedReports.length / reports.length) * 100) : 0,
      avgHarvestToShelfDays: count > 0 ? Math.round((totalDays / count) * 10) / 10 : 0,
      alertsCount: alerts.length,
      blockedCount: products.filter(p => p.isBlocked).length,
      recalledCount: products.filter(p => p.isRecalled).length,
    },
    products: products.map(p => ({
      batchNumber: p.batchNumber,
      name: p.name,
      category: p.category,
      farmName: p.farmName,
      quantity: p.quantity,
      unit: p.unit,
      manager: p.manager,
      isBlocked: p.isBlocked,
      isRecalled: p.isRecalled,
    })),
    inspections: reports.map(r => ({
      batchNumber: r.batchNumber,
      agency: r.agency,
      inspector: r.inspector,
      inspectDate: r.inspectDate,
      overallQualified: r.overallQualified,
      unqualifiedItems: r.items.filter(i => !i.isQualified).map(i => i.name),
    })),
    alerts: alerts.map(a => ({
      type: a.type,
      level: a.level,
      batchNumber: a.batchNumber,
      title: a.title,
      message: a.message,
      createdAt: a.createdAt,
    })),
  }

  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Content-Disposition', `attachment; filename="monthly-report-${targetMonth}.json"`)
  res.json({ success: true, data: report })
})

export default router
