import { Router, type Request, type Response } from 'express'
import {
  getAlerts,
  markAlertAsRead,
  addAlert,
  getProducts,
  updateProduct,
} from '../store/index.js'
import type { Alert, ApiResponse } from '../types.js'
import { generateId } from '../utils/hash.js'

const router = Router()

router.get('/', (req: Request, res: Response<ApiResponse<Alert[]>>) => {
  const { type, level, isRead } = req.query
  let alerts = getAlerts()

  if (type) {
    alerts = alerts.filter(a => a.type === type)
  }
  if (level) {
    alerts = alerts.filter(a => a.level === level)
  }
  if (isRead !== undefined) {
    alerts = alerts.filter(a => a.isRead === (isRead === 'true'))
  }

  res.json({ success: true, data: alerts })
})

router.put('/:id/read', (req: Request, res: Response<ApiResponse>) => {
  const result = markAlertAsRead(req.params.id)
  if (!result) {
    res.status(404).json({ success: false, error: '预警不存在' })
    return
  }
  res.json({ success: true, message: '已标记为已读' })
})

router.post('/check-shelf-life', (req: Request, res: Response<ApiResponse<{ generated: number }>>) => {
  const products = getProducts()
  const now = new Date()
  let generated = 0

  products.forEach(product => {
    if (product.isBlocked || product.isRecalled) return

    const harvestDate = new Date(product.harvestDate)
    const expiryDate = new Date(harvestDate.getTime() + product.shelfLifeDays * 24 * 60 * 60 * 1000)
    const daysLeft = Math.ceil((expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))

    if (daysLeft <= 7 && daysLeft > 0) {
      addAlert({
        id: generateId(),
        type: 'shelfLife',
        level: 'warning',
        batchNumber: product.batchNumber,
        title: '保质期即将到期',
        message: `批次 ${product.batchNumber} (${product.name}) 还有 ${daysLeft} 天到期`,
        createdAt: now.toISOString(),
        isRead: false,
      })
      generated++
    } else if (daysLeft <= 0) {
      addAlert({
        id: generateId(),
        type: 'shelfLife',
        level: 'danger',
        batchNumber: product.batchNumber,
        title: '保质期已过期',
        message: `批次 ${product.batchNumber} (${product.name}) 已过期 ${Math.abs(daysLeft)} 天`,
        createdAt: now.toISOString(),
        isRead: false,
      })
      generated++
    }
  })

  res.json({ success: true, data: { generated }, message: `生成 ${generated} 条保质期预警` })
})

router.post('/recall', (req: Request, res: Response<ApiResponse<{ notified: number }>>) => {
  const { batchNumber, reason } = req.body

  if (!batchNumber) {
    res.status(400).json({ success: false, error: '缺少批次编号' })
    return
  }

  const product = updateProduct(batchNumber, {
    isRecalled: true,
    recallReason: reason || '产品召回',
    recallDate: new Date().toISOString(),
  })

  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  addAlert({
    id: generateId(),
    type: 'recall',
    level: 'danger',
    batchNumber,
    title: '产品召回通知',
    message: `批次 ${batchNumber} (${product.name}) 已被召回，原因：${reason || '产品召回'}。所有下游环节请注意。`,
    createdAt: new Date().toISOString(),
    isRead: false,
  })

  res.json({ success: true, data: { notified: 1 }, message: '召回通知已下发' })
})

router.get('/related/:batchNumber', (req: Request, res: Response<ApiResponse>) => {
  const { batchNumber } = req.params
  const products = getProducts()
  const source = products.find(p => p.batchNumber === batchNumber)

  if (!source) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  const related = products.filter(p =>
    p.id !== source.id && (
      p.farmName === source.farmName ||
      p.category === source.category ||
      p.manager === source.manager
    )
  )

  res.json({
    success: true,
    data: {
      source,
      related,
      relatedByFarm: related.filter(p => p.farmName === source.farmName),
      relatedByCategory: related.filter(p => p.category === source.category),
    }
  })
})

export default router
