import { Router, type Request, type Response } from 'express'
import {
  getProducts,
  getProductByBatch,
  addProduct,
  updateProduct,
} from '../store/index.js'
import type { Product, ApiResponse } from '../types.js'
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
  const product = getProductByBatch(req.params.batchNumber)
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
  const product = updateProduct(req.params.batchNumber, {
    isBlocked: true,
    blockReason: reason || '质检不合格',
  })
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  res.json({ success: true, data: product, message: '批次已阻断' })
})

router.put('/:batchNumber/recall', (req: Request, res: Response<ApiResponse<Product>>) => {
  const { reason } = req.body
  const product = updateProduct(req.params.batchNumber, {
    isRecalled: true,
    recallReason: reason || '产品召回',
    recallDate: new Date().toISOString(),
  })
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  res.json({ success: true, data: product, message: '批次已标记召回' })
})

export default router
