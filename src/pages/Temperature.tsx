import { useState, useEffect } from 'react'
import { api, formatDate, formatDateOnly } from '@/api'
import type { Product, TemperatureRecord } from '@/types'
import { Thermometer, AlertTriangle, MapPin, Activity, RefreshCw } from 'lucide-react'

interface ThresholdInfo {
  min: number
  max: number
  hasAbnormal: boolean
}

export default function Temperature() {
  const [products, setProducts] = useState<Product[]>([])
  const [selectedBatch, setSelectedBatch] = useState<string>('')
  const [records, setRecords] = useState<TemperatureRecord[]>([])
  const [threshold, setThreshold] = useState<ThresholdInfo | null>(null)
  const [loading, setLoading] = useState(false)

  const loadProducts = async () => {
    const res = await api.get<Product[]>('/products?isBlocked=false')
    if (res.success && res.data) {
      setProducts(res.data)
      if (res.data.length > 0 && !selectedBatch) {
        const strawberry = res.data.find(p => p.category === '草莓')
        setSelectedBatch(strawberry?.batchNumber || res.data[0].batchNumber)
      }
    }
  }

  const loadTemperatureData = async (batchNumber: string) => {
    if (!batchNumber) return
    setLoading(true)
    try {
      const [recordsRes, thresholdRes] = await Promise.all([
        api.get<TemperatureRecord[]>(`/temperature/${batchNumber}`),
        api.get<ThresholdInfo>(`/temperature/${batchNumber}/threshold`),
      ])

      if (recordsRes.success && recordsRes.data) {
        setRecords(recordsRes.data)
      }
      if (thresholdRes.success && thresholdRes.data) {
        setThreshold(thresholdRes.data)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProducts()
  }, [])

  useEffect(() => {
    if (selectedBatch) {
      loadTemperatureData(selectedBatch)
    }
  }, [selectedBatch])

  const selectedProduct = products.find(p => p.batchNumber === selectedBatch)
  const abnormalCount = records.filter(r => r.isAbnormal).length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Thermometer className="text-red-500" size={28} />
          <div>
            <h2 className="text-xl font-semibold text-slate-800">温度监控与冷链追踪</h2>
            <p className="text-sm text-slate-500">实时监控运输温度，超出阈值自动告警</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedBatch}
            onChange={(e) => setSelectedBatch(e.target.value)}
            className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          >
            {products.map(p => (
              <option key={p.batchNumber} value={p.batchNumber}>
                {p.name} - {p.batchNumber}
              </option>
            ))}
          </select>
          <button
            onClick={() => loadTemperatureData(selectedBatch)}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            刷新
          </button>
        </div>
      </div>

      {selectedProduct && threshold && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
            <div className="text-sm text-slate-500 mb-1">产品名称</div>
            <div className="text-xl font-semibold text-slate-800">{selectedProduct.name}</div>
            <div className="text-xs text-slate-400 mt-1">{selectedProduct.batchNumber}</div>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
            <div className="text-sm text-slate-500 mb-1">温控阈值</div>
            <div className="text-xl font-semibold text-blue-600">
              {threshold.min}°C ~ {threshold.max}°C
            </div>
            <div className="text-xs text-slate-400 mt-1">标准温度范围</div>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
            <div className="text-sm text-slate-500 mb-1">记录总数</div>
            <div className="text-xl font-semibold text-slate-800">{records.length}</div>
            <div className="text-xs text-slate-400 mt-1">条温度记录</div>
          </div>
          <div className={`bg-white rounded-xl p-5 shadow-sm border ${threshold.hasAbnormal ? 'border-red-300 bg-red-50/30' : 'border-slate-200'}`}>
            <div className="text-sm text-slate-500 mb-1">异常记录</div>
            <div className={`text-xl font-semibold ${threshold.hasAbnormal ? 'text-red-600' : 'text-emerald-600'}`}>
              {abnormalCount}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {threshold.hasAbnormal ? '冷链异常' : '状态正常'}
            </div>
          </div>
        </div>
      )}

      {records.length > 0 && threshold && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-medium text-slate-800 flex items-center gap-2">
              <Activity size={18} />
              温度变化曲线
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              温度范围 {Math.min(...records.map(r => r.temperature)).toFixed(1)}°C ~ {Math.max(...records.map(r => r.temperature)).toFixed(1)}°C
              {threshold.hasAbnormal && (
                <span className="ml-2 text-red-600 flex items-center gap-1 inline-flex">
                  <AlertTriangle size={14} />
                  包含 {abnormalCount} 条异常记录
                </span>
              )}
            </p>
          </div>
          <div className="p-6">
            <TemperatureChart records={records} threshold={threshold} />
          </div>
        </div>
      )}

      {records.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-medium text-slate-800">温度记录明细</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">时间</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">温度</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">状态</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">位置</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">设备ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map(record => (
                  <tr key={record.id} className={record.isAbnormal ? 'bg-red-50/50' : ''}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                      {formatDate(record.timestamp)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`font-mono font-semibold ${record.isAbnormal ? 'text-red-600' : 'text-slate-800'}`}>
                        {record.temperature.toFixed(1)}°C
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {record.isAbnormal ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-700 bg-red-100 rounded-full">
                          <AlertTriangle size={12} />
                          异常
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-100 rounded-full">
                          正常
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                      {record.latitude && record.longitude ? (
                        <span className="flex items-center gap-1">
                          <MapPin size={14} />
                          {record.latitude.toFixed(4)}, {record.longitude.toFixed(4)}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono">
                      {record.deviceId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {records.length === 0 && !loading && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <Thermometer size={48} className="mx-auto text-slate-300 mb-4" />
          <p className="text-slate-500">该批次暂无温度记录</p>
        </div>
      )}
    </div>
  )
}

function TemperatureChart({ records, threshold }: { records: TemperatureRecord[]; threshold: ThresholdInfo }) {
  const width = 800
  const height = 300
  const padding = { top: 40, right: 40, bottom: 60, left: 50 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  const temps = records.map(r => r.temperature)
  const minTemp = Math.min(...temps, threshold.min) - 2
  const maxTemp = Math.max(...temps, threshold.max) + 2
  const tempRange = maxTemp - minTemp

  const getX = (index: number) => padding.left + (index / (records.length - 1)) * chartWidth
  const getY = (temp: number) => padding.top + chartHeight - ((temp - minTemp) / tempRange) * chartHeight

  const points = records.map((r, i) => `${getX(i)},${getY(r.temperature)}`)
  const pathD = `M ${points.join(' L ')}`

  const yTicks = []
  for (let t = Math.ceil(minTemp); t <= Math.floor(maxTemp); t++) {
    yTicks.push(t)
  }

  const getAbnormalRanges = () => {
    const ranges: Array<{ start: number; end: number }> = []
    let inRange = false
    let rangeStart = 0

    for (let i = 0; i < records.length; i++) {
      if (records[i].isAbnormal) {
        if (!inRange) {
          inRange = true
          rangeStart = i
        }
      } else {
        if (inRange) {
          ranges.push({ start: rangeStart, end: i - 1 })
          inRange = false
        }
      }
    }
    if (inRange) {
      ranges.push({ start: rangeStart, end: records.length - 1 })
    }
    return ranges
  }

  const abnormalRanges = getAbnormalRanges()
  const xLabels = records.filter((_, i) => i % 4 === 0 || i === records.length - 1)

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ minWidth: width }}>
        <defs>
          <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map(t => (
          <g key={t}>
            <line
              x1={padding.left}
              y1={getY(t)}
              x2={width - padding.right}
              y2={getY(t)}
              stroke="#e2e8f0"
              strokeDasharray="4 4"
            />
            <text
              x={padding.left - 10}
              y={getY(t) + 4}
              textAnchor="end"
              className="text-xs fill-slate-500"
            >
              {t}°C
            </text>
          </g>
        ))}

        {abnormalRanges.map((range, i) => (
          <rect
            key={i}
            x={getX(range.start) - (range.start > 0 ? (getX(1) - getX(0)) / 2 : 0)}
            y={padding.top}
            width={getX(range.end) - getX(range.start) + (getX(1) - getX(0))}
            height={chartHeight}
            fill="#fef2f2"
            opacity="0.6"
          />
        ))}

        <line
          x1={padding.left}
          y1={getY(threshold.max)}
          x2={width - padding.right}
          y2={getY(threshold.max)}
          stroke="#ef4444"
          strokeWidth="2"
          strokeDasharray="8 4"
        />
        <text
          x={width - padding.right + 5}
          y={getY(threshold.max) + 4}
          className="text-xs fill-red-500 font-medium"
        >
          上限 {threshold.max}°C
        </text>

        <line
          x1={padding.left}
          y1={getY(threshold.min)}
          x2={width - padding.right}
          y2={getY(threshold.min)}
          stroke="#ef4444"
          strokeWidth="2"
          strokeDasharray="8 4"
        />
        <text
          x={width - padding.right + 5}
          y={getY(threshold.min) + 4}
          className="text-xs fill-red-500 font-medium"
        >
          下限 {threshold.min}°C
        </text>

        <path
          d={`${pathD} L ${getX(records.length - 1)},${getY(minTemp)} L ${getX(0)},${getY(minTemp)} Z`}
          fill="url(#tempGradient)"
        />

        <path
          d={pathD}
          fill="none"
          stroke="#10b981"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {records.map((r, i) => (
          <g key={r.id}>
            <circle
              cx={getX(i)}
              cy={getY(r.temperature)}
              r={r.isAbnormal ? 6 : 4}
              fill={r.isAbnormal ? '#ef4444' : '#10b981'}
              stroke="white"
              strokeWidth="2"
            />
            {r.isAbnormal && (
              <text
                x={getX(i)}
                y={getY(r.temperature) - 12}
                textAnchor="middle"
                className="text-xs fill-red-600 font-bold"
              >
                {r.temperature.toFixed(1)}°C
              </text>
            )}
          </g>
        ))}

        {xLabels.map((r, i) => (
          <text
            key={r.id}
            x={getX(records.indexOf(r))}
            y={height - padding.bottom + 25}
            textAnchor="middle"
            className="text-xs fill-slate-500"
          >
            {new Date(r.timestamp).getHours()}:00
          </text>
        ))}

        <line x1={padding.left} y1={height - padding.bottom} x2={width - padding.right} y2={height - padding.bottom} stroke="#94a3b8" strokeWidth="1" />
        <line x1={padding.left} y1={padding.top} x2={padding.left} y2={height - padding.bottom} stroke="#94a3b8" strokeWidth="1" />

        <text x={width / 2} y={height - 10} textAnchor="middle" className="text-xs fill-slate-500">
          时间 (小时)
        </text>
        <text x={15} y={height / 2} textAnchor="middle" className="text-xs fill-slate-500" transform={`rotate(-90, 15, ${height / 2})`}>
          温度 (°C)
        </text>
      </svg>
    </div>
  )
}
