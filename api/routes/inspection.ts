import { Router, type Request, type Response } from 'express'
import {
  getInspectionReport,
  addInspectionReport,
  updateProduct,
  getProductByBatch,
  getProductByIdOrBatch,
  addAlert,
} from '../store/index.js'
import type { InspectionReport, ApiResponse } from '../types.js'
import { generateId } from '../utils/hash.js'

const router = Router()

router.get('/:batchNumber', (req: Request, res: Response<ApiResponse<InspectionReport>>) => {
  const report = getInspectionReport(req.params.batchNumber)
  if (!report) {
    res.status(404).json({ success: false, error: '检测报告不存在' })
    return
  }
  res.json({ success: true, data: report })
})

router.post('/', (req: Request, res: Response<ApiResponse<InspectionReport>>) => {
  const {
    batchNumber,
    agency,
    inspector,
    inspectDate,
    items,
    reportUrl,
  } = req.body

  if (!batchNumber || !agency || !inspector || !inspectDate || !items || !Array.isArray(items)) {
    res.status(400).json({ success: false, error: '缺少必填字段' })
    return
  }

  const product = getProductByBatch(batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  const overallQualified = items.every((item: { isQualified: boolean }) => item.isQualified)

  const report: InspectionReport = {
    id: generateId(),
    batchNumber,
    agency,
    inspector,
    inspectDate,
    items,
    overallQualified,
    reportUrl,
  }

  addInspectionReport(report)

  if (!overallQualified) {
    updateProduct(batchNumber, {
      isBlocked: true,
      blockReason: '质检不合格'
    })

    const unqualifiedItems = items.filter((item: { isQualified: boolean }) => !item.isQualified)
    addAlert({
      id: generateId(),
      type: 'quality',
      level: 'danger',
      batchNumber,
      title: '质检不合格',
      message: `批次 ${batchNumber} 检测不合格，不合格项：${unqualifiedItems.map((i: { name: string }) => i.name).join('、')}`,
      createdAt: new Date().toISOString(),
      isRead: false,
      relatedStage: '检测',
    })

    res.json({
      success: true,
      data: report,
      message: '检测报告录入完成，该批次质检不合格，已阻断流转'
    })
    return
  }

  res.json({ success: true, data: report, message: '检测报告录入完成，质检合格' })
})

export default router
