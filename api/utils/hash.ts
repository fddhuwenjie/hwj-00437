import { createHash } from 'crypto'

export function generateHash(data: string): string {
  return createHash('sha256').update(data).digest('hex')
}

export function calculateRecordHash(
  batchNumber: string,
  stage: string,
  operateTime: string,
  operator: string,
  location: string,
  previousHash: string
): string {
  const data = `${batchNumber}|${stage}|${operateTime}|${operator}|${location}|${previousHash}`
  return generateHash(data)
}

export function generateBatchNumber(category: string, date: string): string {
  const dateStr = date.replace(/-/g, '')
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  const prefix = category.substring(0, 2).toUpperCase()
  return `${prefix}${dateStr}${random}`
}

export function validateHashChain(records: { hash: string; previousHash: string }[]): boolean {
  if (records.length === 0) return true
  
  for (let i = 1; i < records.length; i++) {
    if (records[i].previousHash !== records[i - 1].hash) {
      return false
    }
  }
  return true
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}
