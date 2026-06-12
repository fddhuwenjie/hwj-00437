import { Router, type Request, type Response } from 'express'
import {
  getProcessRecords,
  getLatestRecord,
  addProcessRecord,
  getProductByBatch,
  getProductByIdOrBatch,
  addAlert,
} from '../store/index.js'
import type { ProcessRecord, ApiResponse, ProcessStage } from '../types.js'
import { PROCESS_STAGES } from '../types.js'
import { calculateRecordHash, generateId, validateHashChain } from '../utils/hash.js'

const router = Router()

router.get('/:batchNumber', (req: Request, res: Response<ApiResponse<ProcessRecord[]>>) => {
  const product = getProductByIdOrBatch(req.params.batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  const records = getProcessRecords(product.batchNumber)
  res.json({ success: true, data: records })
})

router.get('/:batchNumber/validate', (req: Request, res: Response<ApiResponse<{ valid: boolean; invalidIndex?: number }>>) => {
  const product = getProductByIdOrBatch(req.params.batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }
  const records = getProcessRecords(product.batchNumber)
  const valid = validateHashChain(records)
  let invalidIndex: number | undefined

  if (!valid) {
    for (let i = 1; i < records.length; i++) {
      if (records[i].previousHash !== records[i - 1].hash) {
        invalidIndex = i
        break
      }
    }
  }

  res.json({ success: true, data: { valid, invalidIndex } })
})

router.post('/', (req: Request, res: Response<ApiResponse<ProcessRecord>>) => {
  const {
    batchNumber,
    stage,
    operateTime,
    operator,
    location,
    photoUrl,
    remarks,
    temperature,
  } = req.body

  if (!batchNumber || !stage || !operator || !location) {
    res.status(400).json({ success: false, error: '缺少必填字段' })
    return
  }

  const product = getProductByIdOrBatch(batchNumber)
  if (!product) {
    res.status(404).json({ success: false, error: '产品批次不存在' })
    return
  }

  if (product.isBlocked) {
    res.status(400).json({ success: false, error: `该批次已被阻断：${product.blockReason}，不允许进入下一环节` })
    return
  }

  const currentStageIndex = PROCESS_STAGES.indexOf(stage as ProcessStage)
  if (currentStageIndex === -1) {
    res.status(400).json({ success: false, error: '无效的流程阶段' })
    return
  }

  const latest = getLatestRecord(batchNumber)
  const latestStageIndex = latest ? PROCESS_STAGES.indexOf(latest.stage) : -1

  if (latest && latestStageIndex >= currentStageIndex) {
    res.status(400).json({
      success: false,
      error: `流程顺序错误：当前最新阶段是"${latest.stage}"，不能回退到"${stage}"`
    })
    return
  }

  if (currentStageIndex !== latestStageIndex + 1 && currentStageIndex !== 0) {
    res.status(400).json({
      success: false,
      error: `流程顺序错误：应先完成"${PROCESS_STAGES[latestStageIndex + 1]}"阶段`
    })
    return
  }

  const previousHash = latest ? latest.hash : '0'
  const hash = calculateRecordHash(
    batchNumber,
    stage,
    operateTime || new Date().toISOString(),
    operator,
    location,
    previousHash
  )

  const record: ProcessRecord = {
    id: generateId(),
    batchNumber,
    stage: stage as ProcessStage,
    operateTime: operateTime || new Date().toISOString(),
    operator,
    location,
    photoUrl,
    remarks,
    temperature,
    previousHash,
    hash,
  }

  addProcessRecord(record)

  if (stage === '运输' && temperature !== undefined) {
    const maxTemp = 10
    if (temperature > maxTemp) {
      addAlert({
        id: generateId(),
        type: 'temperature',
        level: 'danger',
        batchNumber,
        title: '运输温度异常',
        message: `批次 ${batchNumber} 运输温度 ${temperature}°C 超过标准值 ${maxTemp}°C`,
        createdAt: new Date().toISOString(),
        isRead: false,
        relatedStage: '运输',
      })
    }
  }

  res.json({ success: true, data: record, message: '流转记录添加成功' })
})

export default router
