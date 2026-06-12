import { Router, type Request, type Response } from 'express'
import {
  getTraceCodes,
  getTraceCodeByBatch,
  addTraceCode,
  getProductByBatch,
  getProductByIdOrBatch,
  updateProduct,
} from '../store/index.js'
import type { TraceCode, ApiResponse } from '../types.js'
import { CATEGORY_ABBREVIATION } from '../types.js'
import { generateId } from '../utils/hash.js'

const router = Router()

function generateTraceCode(category: string, date: string): string {
  const prefix = CATEGORY_ABBREVIATION[category as keyof typeof CATEGORY_ABBREVIATION] || category.substring(0, 3).toUpperCase()
  const dateStr = date.replace(/-/g, '')
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `${prefix}-${dateStr}-${random}`
}

router.get('/', (req: Request, res: Response<ApiResponse<TraceCode[]>>) => {
  const traceCodes = getTraceCodes()
  res.json({ success: true, data: traceCodes })
})

router.get('/:batchNumber', (req: Request, res: Response<ApiResponse<TraceCode>>) => {
  const product = getProductByIdOrBatch(req.params.batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  const traceCode = getTraceCodeByBatch(product.batchNumber)
  if (!traceCode) {
    res.status(404).json({ success: false, error: '溯源码不存在' })
    return
  }
  res.json({ success: true, data: traceCode })
})

router.post('/generate/:batchNumber', (req: Request, res: Response<ApiResponse<TraceCode>>) => {
  const idOrBatch = req.params.batchNumber
  const product = getProductByIdOrBatch(idOrBatch)

  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  const batchNumber = product.batchNumber

  const existing = getTraceCodeByBatch(batchNumber)
  if (existing) {
    res.status(400).json({ success: false, error: '该批次已生成溯源码' })
    return
  }

  const code = generateTraceCode(product.category, product.harvestDate)
  const traceCode: TraceCode = {
    id: generateId(),
    code,
    batchNumber,
    createdAt: new Date().toISOString(),
  }

  addTraceCode(traceCode)
  updateProduct(batchNumber, { traceCode: code })

  res.json({ success: true, data: traceCode, message: '溯源码生成成功' })
})

router.post('/generate/batch', (req: Request, res: Response<ApiResponse<TraceCode[]>>) => {
  const { batchNumbers } = req.body as { batchNumbers: string[] }

  if (!Array.isArray(batchNumbers) || batchNumbers.length === 0) {
    res.status(400).json({ success: false, error: '请选择要生成溯源码的批次' })
    return
  }

  const generated: TraceCode[] = []
  const failed: string[] = []

  for (const idOrBatch of batchNumbers) {
    const product = getProductByIdOrBatch(idOrBatch)
    if (!product) {
      failed.push(`${idOrBatch}: 批次不存在`)
      continue
    }

    const batchNumber = product.batchNumber
    const existing = getTraceCodeByBatch(batchNumber)
    if (existing) {
      failed.push(`${batchNumber}: 已存在溯源码`)
      continue
    }

    const code = generateTraceCode(product.category, product.harvestDate)
    const traceCode: TraceCode = {
      id: generateId(),
      code,
      batchNumber,
      createdAt: new Date().toISOString(),
    }

    addTraceCode(traceCode)
    updateProduct(batchNumber, { traceCode: code })
    generated.push(traceCode)
  }

  if (generated.length === 0) {
    res.status(400).json({
      success: false,
      error: `批量生成失败: ${failed.join('; ')}`,
    })
    return
  }

  res.json({
    success: true,
    data: generated,
    message: `成功生成 ${generated.length} 个溯源码${failed.length > 0 ? `，失败 ${failed.length} 个: ${failed.join('; ')}` : ''}`,
  })
})

export default router
