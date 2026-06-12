import { Router, type Request, type Response } from 'express'
import {
  getProducts,
  getProductByBatch,
  getProductByIdOrBatch,
  addProduct,
  updateProduct,
  getProcessRecords,
  addRecallNotification,
  addAlert,
  getOriginGroupByBatch,
  getProducts as getAllProducts,
} from '../store/index.js'
import type { Product, ApiResponse, RecallNotification } from '../types.js'
import { generateBatchNumber, generateId } from '../utils/hash.js'

const router = Router()

router.get('/', (req: Request, res: Response<ApiResponse<Product[]>>) => {
  const { category, isBlocked, isRecalled } = req.query
  let products = getProducts()

  if (category) {
    products = products.filter(p => p.category === category)
  }
  if (isBlocked !== undefined) {
    products = products.filter(p => p.isBlocked === (isBlocked === 'true'))
  }
  if (isRecalled !== undefined) {
    products = products.filter(p => p.isRecalled === (isRecalled === 'true'))
  }

  res.json({ success: true, data: products })
})

router.get('/:batchNumber', (req: Request, res: Response<ApiResponse<Product>>) => {
  const product = getProductByIdOrBatch(req.params.batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  res.json({ success: true, data: product })
})

router.post('/', (req: Request, res: Response<ApiResponse<Product>>) => {
  const {
    name,
    category,
    farmName,
    farmAddress,
    farmingMethod,
    sowDate,
    harvestDate,
    shelfLifeDays,
    quantity,
    unit,
    manager,
    managerPhone,
    description,
  } = req.body

  if (!name || !category || !farmName || !sowDate || !harvestDate || !manager) {
    res.status(400).json({ success: false, error: '缺少必填字段' })
    return
  }

  const batchNumber = generateBatchNumber(category, harvestDate)
  const product: Product = {
    id: generateId(),
    batchNumber,
    name,
    category,
    farmName,
    farmAddress: farmAddress || '',
    farmingMethod: farmingMethod || '常规',
    sowDate,
    harvestDate,
    shelfLifeDays: shelfLifeDays || 30,
    quantity: quantity || 0,
    unit: unit || 'kg',
    manager,
    managerPhone: managerPhone || '',
    description,
    createdAt: new Date().toISOString(),
    isBlocked: false,
    isRecalled: false,
  }

  addProduct(product)
  res.json({ success: true, data: product, message: '产品登记成功' })
})

router.put('/:batchNumber/block', (req: Request, res: Response<ApiResponse<Product>>) => {
  const { reason } = req.body
  const product = getProductByIdOrBatch(req.params.batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  const updated = updateProduct(product.batchNumber, {
    isBlocked: true,
    blockReason: reason || '质检不合格',
  })
  res.json({ success: true, data: updated, message: '批次已阻断' })
})

router.put('/:batchNumber/recall', (req: Request, res: Response<ApiResponse<Product>>) => {
  const { reason } = req.body
  const product = getProductByIdOrBatch(req.params.batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  const updated = updateProduct(product.batchNumber, {
    isRecalled: true,
    recallReason: reason || '产品召回',
    recallDate: new Date().toISOString(),
  })
  res.json({ success: true, data: updated, message: '批次已标记召回' })
})

interface DownstreamLocation {
  type: 'warehouse' | 'store'
  name: string
  location: string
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

router.post('/:batchNumber/recall', (req: Request, res: Response<ApiResponse<{ product: Product; notifications: RecallNotification[]; relatedBatches: Product[] }>>) => {
  const batchNumberOrId = req.params.batchNumber
  const { reason, includeRelated } = req.body as { reason?: string; includeRelated?: boolean }

  const product = getProductByIdOrBatch(batchNumberOrId)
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
    relatedBatches = getAllProducts().filter(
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

export default router
