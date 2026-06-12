import { Router, type Request, type Response } from 'express'
import {
  getProductByBatch,
  getProductByIdOrBatch,
  updateProduct,
  getProcessRecords,
  getRecallNotifications,
  addRecallNotification,
  confirmRecallNotification,
  getOriginGroupByBatch,
  getOriginGroups,
  findOrCreateOriginGroup,
  addBatchToOriginGroup,
  addAlert,
  getProducts,
} from '../store/index.js'
import type { RecallNotification, ApiResponse, OriginGroup, Product } from '../types.js'
import { generateId } from '../utils/hash.js'

const router = Router()

interface DownstreamLocation {
  type: 'warehouse' | 'store'
  name: string
  location: string
}

interface RecallInfo {
  product: Product
  notifications: RecallNotification[]
  originGroup?: OriginGroup
  relatedBatches: Product[]
}

function findDownstreamLocations(batchNumber: string): DownstreamLocation[] {
  const records = getProcessRecords(batchNumber)
  const locations: DownstreamLocation[] = []

  for (const record of records) {
    if (record.stage === '入库') {
      locations.push({
        type: 'warehouse',
        name: record.location,
        location: record.location,
      })
    } else if (record.stage === '上架') {
      locations.push({
        type: 'store',
        name: record.location,
        location: record.location,
      })
    }
  }

  return locations
}

router.get('/', (req: Request, res: Response) => {
  const recalledProducts = getProducts().filter(p => p.isRecalled)
  const result = recalledProducts.map(product => {
    const notifications = getRecallNotifications(product.batchNumber)
    const originGroup = getOriginGroupByBatch(product.batchNumber)
    const relatedBatches = originGroup
      ? getProducts().filter(p => p.batchNumber !== product.batchNumber && originGroup.batchNumbers.includes(p.batchNumber))
      : []

    return {
      product,
      notifications,
      originGroup,
      relatedBatches,
    }
  })

  res.json({ success: true, data: result })
})

router.get('/notifications/:batchNumber', (req: Request, res: Response<ApiResponse<RecallNotification[]>>) => {
  const notifications = getRecallNotifications(req.params.batchNumber)
  res.json({ success: true, data: notifications })
})

router.get('/origingroups', (req: Request, res: Response<ApiResponse<OriginGroup[]>>) => {
  const groups = getOriginGroups()
  res.json({ success: true, data: groups })
})

router.get('/origingroups/:batchNumber', (req: Request, res: Response<ApiResponse<{ group: OriginGroup; batches: Product[] }>>) => {
  const group = getOriginGroupByBatch(req.params.batchNumber)
  if (!group) {
    res.status(404).json({ success: false, error: '未找到同源批次组' })
    return
  }

  const batches = getProducts().filter(p => group.batchNumbers.includes(p.batchNumber))
  res.json({ success: true, data: { group, batches } })
})

router.post('/:batchNumber', (req: Request, res: Response<ApiResponse<{ product: Product; notifications: RecallNotification[]; relatedBatches: Product[] }>>) => {
  const idOrBatch = req.params.batchNumber
  const { reason, includeRelated } = req.body as { reason?: string; includeRelated?: boolean }

  const product = getProductByIdOrBatch(idOrBatch)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  const batchNumber = product.batchNumber

  if (product.isRecalled) {
    res.status(400).json({ success: false, error: '该批次已在召回中' })
    return
  }

  updateProduct(batchNumber, {
    isRecalled: true,
    recallReason: reason || '产品召回',
    recallDate: new Date().toISOString(),
  })

  const updatedProduct = getProductByBatch(batchNumber)!

  const downstreamLocations = findDownstreamLocations(batchNumber)
  const notifications: RecallNotification[] = []

  for (const loc of downstreamLocations) {
    const notification: RecallNotification = {
      id: generateId(),
      recallBatchNumber: batchNumber,
      type: loc.type,
      name: loc.name,
      location: loc.location,
      status: 'pending',
      createdAt: new Date().toISOString(),
    }
    addRecallNotification(notification)
    notifications.push(notification)
  }

  addAlert({
    id: generateId(),
    type: 'recall',
    level: 'danger',
    batchNumber,
    title: '产品召回',
    message: `批次 ${batchNumber} (${product.name}) 已启动召回，涉及 ${downstreamLocations.filter(l => l.type === 'warehouse').length} 个仓库和 ${downstreamLocations.filter(l => l.type === 'store').length} 个门店。`,
    createdAt: new Date().toISOString(),
    isRead: false,
  })

  const originGroup = getOriginGroupByBatch(batchNumber)
  let relatedBatches: Product[] = []

  if (includeRelated && originGroup) {
    relatedBatches = getProducts().filter(
      p => p.batchNumber !== batchNumber && originGroup.batchNumbers.includes(p.batchNumber) && !p.isRecalled
    )

    for (const related of relatedBatches) {
      updateProduct(related.batchNumber, {
        isRecalled: true,
        recallReason: `连带召回：${reason || '同源批次召回'}`,
        recallDate: new Date().toISOString(),
      })

      const relatedLocations = findDownstreamLocations(related.batchNumber)
      for (const loc of relatedLocations) {
        const notification: RecallNotification = {
          id: generateId(),
          recallBatchNumber: related.batchNumber,
          type: loc.type,
          name: loc.name,
          location: loc.location,
          status: 'pending',
          createdAt: new Date().toISOString(),
        }
        addRecallNotification(notification)
      }

      addAlert({
        id: generateId(),
        type: 'recall',
        level: 'danger',
        batchNumber: related.batchNumber,
        title: '同源批次连带召回',
        message: `批次 ${related.batchNumber} (${related.name}) 因同源批次 ${batchNumber} 连带召回。`,
        createdAt: new Date().toISOString(),
        isRead: false,
      })
    }
  }

  res.json({
    success: true,
    data: {
      product: updatedProduct,
      notifications,
      relatedBatches,
    },
    message: `召回已启动，${notifications.length} 个通知已生成${relatedBatches.length > 0 ? `，连带召回 ${relatedBatches.length} 个同源批次` : ''}`,
  })
})

router.put('/notifications/:id/confirm', (req: Request, res: Response<ApiResponse<RecallNotification>>) => {
  const success = confirmRecallNotification(req.params.id)
  if (!success) {
    res.status(404).json({ success: false, error: '通知不存在' })
    return
  }

  const updated = getRecallNotifications().find(n => n.id === req.params.id)
  res.json({ success: true, data: updated, message: '已确认召回' })
})

export default router
