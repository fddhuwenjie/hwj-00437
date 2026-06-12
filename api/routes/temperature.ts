import { Router, type Request, type Response } from 'express'
import {
  getTemperatureRecords,
  addTemperatureRecord,
  getProductByBatch,
  getProductByIdOrBatch,
  updateProduct,
  addAlert,
  hasAbnormalTemperature,
} from '../store/index.js'
import type { TemperatureRecord, ApiResponse } from '../types.js'
import { TEMPERATURE_THRESHOLDS } from '../types.js'
import { generateId } from '../utils/hash.js'

const router = Router()

router.get('/:batchNumber', (req: Request, res: Response<ApiResponse<TemperatureRecord[]>>) => {
  const product = getProductByIdOrBatch(req.params.batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  const records = getTemperatureRecords(product.batchNumber)
  res.json({ success: true, data: records })
})

router.get('/:batchNumber/threshold', (req: Request, res: Response<ApiResponse<{ min: number; max: number; hasAbnormal: boolean }>>) => {
  const product = getProductByIdOrBatch(req.params.batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  const threshold = TEMPERATURE_THRESHOLDS[product.category] || { min: 0, max: 25 }
  const hasAbnormal = hasAbnormalTemperature(product.batchNumber)

  res.json({
    success: true,
    data: {
      ...threshold,
      hasAbnormal,
    },
  })
})

router.post('/:batchNumber', (req: Request, res: Response<ApiResponse<TemperatureRecord>>) => {
  const idOrBatch = req.params.batchNumber
  const { timestamp, temperature, latitude, longitude, deviceId } = req.body

  const product = getProductByIdOrBatch(idOrBatch)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  const batchNumber = product.batchNumber

  if (temperature === undefined || temperature === null) {
    res.status(400).json({ success: false, error: '温度值必填' })
    return
  }

  const threshold = TEMPERATURE_THRESHOLDS[product.category] || { min: 0, max: 25 }
  const isAbnormal = temperature < threshold.min || temperature > threshold.max

  const record: TemperatureRecord = {
    id: generateId(),
    batchNumber,
    timestamp: timestamp || new Date().toISOString(),
    temperature: Number(temperature),
    latitude: latitude !== undefined ? Number(latitude) : undefined,
    longitude: longitude !== undefined ? Number(longitude) : undefined,
    deviceId: deviceId || 'unknown',
    isAbnormal,
  }

  addTemperatureRecord(record)

  if (isAbnormal) {
    updateProduct(batchNumber, { hasColdChainAbnormal: true })

    const existingAlerts = getTemperatureRecords(batchNumber).filter(r => r.isAbnormal)
    if (existingAlerts.length === 1) {
      addAlert({
        id: generateId(),
        type: 'temperature',
        level: 'danger',
        batchNumber,
        title: '冷链温度异常',
        message: `批次 ${batchNumber} (${product.name}) 温度 ${temperature}°C 超出阈值范围 ${threshold.min}-${threshold.max}°C，已标记为冷链异常。`,
        createdAt: new Date().toISOString(),
        isRead: false,
        relatedStage: '运输',
      })
    }
  }

  res.json({
    success: true,
    data: record,
    message: isAbnormal ? '温度记录已提交，超出阈值告警' : '温度记录已提交',
  })
})

router.post('/:batchNumber/batch', (req: Request, res: Response<ApiResponse<TemperatureRecord[]>>) => {
  const idOrBatch = req.params.batchNumber
  const { records } = req.body as { records: Array<{ timestamp: string; temperature: number; latitude?: number; longitude?: number; deviceId?: string }> }

  const product = getProductByIdOrBatch(idOrBatch)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  const batchNumber = product.batchNumber

  if (!Array.isArray(records) || records.length === 0) {
    res.status(400).json({ success: false, error: '温度记录数据不能为空' })
    return
  }

  const threshold = TEMPERATURE_THRESHOLDS[product.category] || { min: 0, max: 25 }
  const savedRecords: TemperatureRecord[] = []
  let hasAnyAbnormal = false

  for (const item of records) {
    const isAbnormal = item.temperature < threshold.min || item.temperature > threshold.max
    if (isAbnormal) hasAnyAbnormal = true

    const record: TemperatureRecord = {
      id: generateId(),
      batchNumber,
      timestamp: item.timestamp || new Date().toISOString(),
      temperature: Number(item.temperature),
      latitude: item.latitude !== undefined ? Number(item.latitude) : undefined,
      longitude: item.longitude !== undefined ? Number(item.longitude) : undefined,
      deviceId: item.deviceId || 'unknown',
      isAbnormal,
    }

    addTemperatureRecord(record)
    savedRecords.push(record)
  }

  if (hasAnyAbnormal) {
    updateProduct(batchNumber, { hasColdChainAbnormal: true })

    const existingAbnormalCount = getTemperatureRecords(batchNumber).filter(r => r.isAbnormal).length
    if (existingAbnormalCount === savedRecords.filter(r => r.isAbnormal).length) {
      addAlert({
        id: generateId(),
        type: 'temperature',
        level: 'danger',
        batchNumber,
        title: '冷链温度异常',
        message: `批次 ${batchNumber} (${product.name}) 检测到温度异常，已标记为冷链异常。`,
        createdAt: new Date().toISOString(),
        isRead: false,
        relatedStage: '运输',
      })
    }
  }

  res.json({
    success: true,
    data: savedRecords,
    message: `成功提交 ${savedRecords.length} 条温度记录${hasAnyAbnormal ? '，包含异常数据' : ''}`,
  })
})

export default router
