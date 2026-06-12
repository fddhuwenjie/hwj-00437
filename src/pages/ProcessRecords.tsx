import { useEffect, useState } from 'react'
import { api, formatDate, shortHash } from '@/api'
import type { Product, ProcessRecord } from '@/types'
import { PROCESS_STAGES } from '@/types'
import {
  GitBranch,
  Plus,
  X,
  Search,
  MapPin,
  User,
  Clock,
  Camera,
  MessageSquare,
  Thermometer,
  AlertCircle,
  CheckCircle2,
  Lock,
  ChevronDown,
  ChevronUp,
  Package,
} from 'lucide-react'

const stageColors: Record<string, { bg: string; text: string; light: string; border: string }> = {
  '种植': { bg: 'bg-lime-500', text: 'text-lime-700', light: 'bg-lime-50', border: 'border-lime-200' },
  '采收': { bg: 'bg-green-500', text: 'text-green-700', light: 'bg-green-50', border: 'border-green-200' },
  '检测': { bg: 'bg-blue-500', text: 'text-blue-700', light: 'bg-blue-50', border: 'border-blue-200' },
  '包装': { bg: 'bg-indigo-500', text: 'text-indigo-700', light: 'bg-indigo-50', border: 'border-indigo-200' },
  '运输': { bg: 'bg-purple-500', text: 'text-purple-700', light: 'bg-purple-50', border: 'border-purple-200' },
  '入库': { bg: 'bg-orange-500', text: 'text-orange-700', light: 'bg-orange-50', border: 'border-orange-200' },
  '上架': { bg: 'bg-emerald-500', text: 'text-emerald-700', light: 'bg-emerald-50', border: 'border-emerald-200' },
}

export default function ProcessRecords() {
  const [products, setProducts] = useState<Product[]>([])
  const [recordsMap, setRecordsMap] = useState<Record<string, ProcessRecord[]>>({})
  const [selectedBatch, setSelectedBatch] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [hashValid, setHashValid] = useState<Record<string, { valid: boolean; invalidIndex?: number } | null>>({})
  const [form, setForm] = useState({
    stage: '' as ProcessRecord['stage'] | '',
    operator: '',
    location: '',
    photoUrl: '',
    remarks: '',
    temperature: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const load = async () => {
    setLoading(true)
    const res = await api.get<Product[]>('/products')
    if (res.success && res.data) {
      setProducts(res.data)
      const map: Record<string, ProcessRecord[]> = {}
      const validMap: Record<string, { valid: boolean; invalidIndex?: number } | null> = {}
      await Promise.all(res.data.map(async p => {
        const rr = await api.get<ProcessRecord[]>(`/process/${p.batchNumber}`)
        if (rr.success && rr.data) map[p.batchNumber] = rr.data
        const vv = await api.get<{ valid: boolean; invalidIndex?: number }>(`/process/${p.batchNumber}/validate`)
        validMap[p.batchNumber] = vv.success ? vv.data || null : null
      }))
      setRecordsMap(map)
      setHashValid(validMap)
      if (res.data.length > 0 && !selectedBatch) setSelectedBatch(res.data[0].batchNumber)
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = products.filter(p =>
    !search || p.batchNumber.toLowerCase().includes(search.toLowerCase()) ||
    p.name.includes(search)
  )

  const selectedProduct = products.find(p => p.batchNumber === selectedBatch)
  const selectedRecords = selectedBatch ? (recordsMap[selectedBatch] || []) : []
  const latestStageIndex = selectedRecords.length > 0 ? PROCESS_STAGES.indexOf(selectedRecords[selectedRecords.length - 1].stage) : -1
  const nextStage = latestStageIndex < PROCESS_STAGES.length - 1 ? PROCESS_STAGES[latestStageIndex + 1] : null

  const submit = async () => {
    if (!selectedBatch || !form.stage || !form.operator || !form.location) {
      setMessage({ type: 'error', text: '请填写必填字段' })
      return
    }
    setSubmitting(true)
    const res = await api.post<ProcessRecord>('/process', {
      batchNumber: selectedBatch,
      stage: form.stage,
      operator: form.operator,
      location: form.location,
      photoUrl: form.photoUrl || undefined,
      remarks: form.remarks || undefined,
      temperature: form.temperature ? Number(form.temperature) : undefined,
    })
    setSubmitting(false)
    if (res.success) {
      setMessage({ type: 'success', text: res.message || '记录添加成功' })
      setShowModal(false)
      setForm({ stage: '', operator: '', location: '', photoUrl: '', remarks: '', temperature: '' })
      setTimeout(() => setMessage(null), 3000)
      load()
    } else {
      setMessage({ type: 'error', text: res.error || '添加失败' })
    }
  }

  const openAddModal = () => {
    if (selectedProduct?.isBlocked) {
      alert(`该批次已被阻断：${selectedProduct.blockReason}，不允许添加流转记录`)
      return
    }
    if (nextStage) {
      setForm(f => ({ ...f, stage: nextStage }))
    }
    setShowModal(true)
  }

  const tempBadge = (t?: number) => {
    if (t === undefined) return null
    if (t > 10) return <span className="inline-flex items-center text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 ml-2"><Thermometer size={12} className="mr-1" />{t}°C ⚠</span>
    return <span className="inline-flex items-center text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 ml-2"><Thermometer size={12} className="mr-1" />{t}°C</span>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">流转记录</h2>
          <p className="text-slate-500 mt-1">区块链风格哈希链，每个环节完整追溯</p>
        </div>
        <button
          onClick={openAddModal}
          disabled={!selectedBatch || !nextStage}
          className="flex items-center justify-center space-x-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors shadow-sm"
        >
          <Plus size={20} />
          <span>添加流转记录</span>
        </button>
      </div>

      {message && (
        <div className={`p-4 rounded-lg flex items-center ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {message.type === 'success' ? <CheckCircle2 size={20} className="mr-2" /> : <AlertCircle size={20} className="mr-2" />}
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <div className="relative">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="搜索批次..."
                className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
              />
            </div>
          </div>
          <div className="max-h-[600px] overflow-auto">
            {loading ? (
              <div className="p-8 text-center text-slate-400">加载中...</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <Package size={36} className="mx-auto mb-2 opacity-30" />
                暂无批次
              </div>
            ) : filtered.map(p => {
              const recs = recordsMap[p.batchNumber] || []
              const valid = hashValid[p.batchNumber]
              const isActive = selectedBatch === p.batchNumber
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedBatch(p.batchNumber)}
                  className={`w-full text-left p-4 border-b border-slate-100 transition-colors ${
                    isActive ? 'bg-emerald-50 border-l-4 border-l-emerald-500' : 'hover:bg-slate-50'
                  } ${p.isBlocked ? 'border-l-4 border-l-red-400' : ''}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-sm font-semibold text-emerald-700">{p.batchNumber}</span>
                    {valid && (
                      valid.valid
                        ? <Lock size={14} className="text-emerald-500" />
                        : <AlertCircle size={14} className="text-red-500" />
                    )}
                  </div>
                  <div className="text-sm font-medium text-slate-800">{p.name}</div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex space-x-0.5">
                      {PROCESS_STAGES.map((s, i) => {
                        const idx = recs.findIndex(r => r.stage === s)
                        const passed = idx !== -1
                        return <div key={s} className={`w-2 h-2 rounded-full ${passed ? stageColors[s].bg : 'bg-slate-200'}`} />
                      })}
                    </div>
                    <span className="text-xs text-slate-500">{recs.length}/7</span>
                  </div>
                  {p.isBlocked && (
                    <div className="mt-2 text-xs text-red-600 flex items-center">
                      <AlertCircle size={12} className="mr-1" />已阻断
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="lg:col-span-3 space-y-4">
          {!selectedBatch || !selectedProduct ? (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-12 text-center text-slate-400">
              <GitBranch size={48} className="mx-auto mb-4 opacity-30" />
              <p>请从左侧选择批次查看流转链</p>
            </div>
          ) : (
            <>
              <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-xl font-bold text-slate-800">{selectedProduct.name}</h3>
                      <span className="font-mono text-sm bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded">{selectedProduct.batchNumber}</span>
                      {hashValid[selectedBatch]?.valid
                        ? <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700"><Lock size={12} className="mr-1" />哈希链完整</span>
                        : hashValid[selectedBatch] && !hashValid[selectedBatch]?.valid
                        ? <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700"><AlertCircle size={12} className="mr-1" />哈希链可能被篡改！</span>
                        : null
                      }
                      {selectedProduct.isBlocked && (
                        <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700 border border-red-200">已阻断: {selectedProduct.blockReason}</span>
                      )}
                      {selectedProduct.isRecalled && (
                        <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-orange-100 text-orange-700">已召回</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div><span className="text-slate-500">产地：</span><span className="text-slate-700">{selectedProduct.farmName}</span></div>
                      <div><span className="text-slate-500">方式：</span><span className="text-slate-700">{selectedProduct.farmingMethod}</span></div>
                      <div><span className="text-slate-500">采收：</span><span className="text-slate-700">{selectedProduct.harvestDate}</span></div>
                      <div><span className="text-slate-500">数量：</span><span className="text-slate-700">{selectedProduct.quantity}{selectedProduct.unit}</span></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
                <h4 className="font-semibold text-slate-800 mb-5 flex items-center">
                  <GitBranch size={20} className="mr-2 text-emerald-600" />
                  流转哈希链时间线
                </h4>
                {selectedRecords.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <GitBranch size={36} className="mx-auto mb-3 opacity-30" />
                    暂无流转记录，点击"添加流转记录"开始
                  </div>
                ) : (
                  <div className="relative">
                    <div className="absolute left-6 top-2 bottom-2 w-0.5 bg-slate-200" />
                    {selectedRecords.map((r, i) => {
                      const c = stageColors[r.stage]
                      const isInvalid = hashValid[selectedBatch]?.invalidIndex === i
                      const isExpanded = expanded[r.id]
                      const prev = i > 0 ? selectedRecords[i - 1] : null
                      const chainBroken = prev && r.previousHash !== prev.hash
                      return (
                        <div key={r.id} className={`relative pl-16 pb-8 last:pb-0`}>
                          <div className={`absolute left-0 w-12 h-12 rounded-full ${c.bg} flex items-center justify-center text-white font-bold text-sm shadow-lg ring-4 ring-white`}>
                            {i + 1}
                          </div>
                          <div className={`rounded-xl border ${c.border} ${c.light} p-5 ${isInvalid || chainBroken ? 'ring-2 ring-red-400' : ''}`}>
                            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                              <div>
                                <div className="flex items-center flex-wrap gap-2">
                                  <span className={`text-lg font-bold ${c.text}`}>{r.stage}</span>
                                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/70 text-slate-600 border border-slate-200">环节 {i + 1}/7</span>
                                  {tempBadge(r.temperature)}
                                  {chainBroken && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700">哈希链断裂！</span>}
                                </div>
                                <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-600">
                                  <span className="flex items-center"><Clock size={14} className="mr-1" />{formatDate(r.operateTime)}</span>
                                  <span className="flex items-center"><User size={14} className="mr-1" />{r.operator}</span>
                                  <span className="flex items-center"><MapPin size={14} className="mr-1" />{r.location}</span>
                                </div>
                              </div>
                              <button
                                onClick={() => setExpanded(e => ({ ...e, [r.id]: !isExpanded }))}
                                className="p-1.5 rounded-lg hover:bg-white transition-colors text-slate-500"
                              >
                                {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                              </button>
                            </div>
                            {r.remarks && (
                              <div className="flex items-start text-sm text-slate-600 bg-white/60 rounded-lg p-3 mb-3">
                                <MessageSquare size={14} className="mr-2 mt-0.5 shrink-0 text-slate-400" />
                                {r.remarks}
                              </div>
                            )}
                            {r.photoUrl && (
                              <div className="mb-3">
                                <img
                                  src={r.photoUrl}
                                  alt={r.stage}
                                  className="rounded-lg w-full max-w-sm h-40 object-cover border border-white shadow"
                                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                                />
                              </div>
                            )}
                            {isExpanded && (
                              <div className="bg-white/70 rounded-lg p-4 space-y-3 text-xs font-mono border border-slate-200">
                                <div>
                                  <div className="text-slate-500 mb-1 flex items-center"><Lock size={12} className="mr-1" />本记录 Hash (SHA-256)</div>
                                  <div className="text-emerald-700 break-all bg-emerald-50 p-2 rounded">{r.hash}</div>
                                </div>
                                <div>
                                  <div className="text-slate-500 mb-1">上条记录 Hash</div>
                                  <div className="text-slate-700 break-all bg-slate-50 p-2 rounded">{r.previousHash === '0' ? '(创世记录) 0' : r.previousHash}</div>
                                </div>
                                <div className="text-slate-500">
                                  校验数据: {r.batchNumber} | {r.stage} | {r.operateTime} | {r.operator} | {r.location}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-800 flex items-center">
                <GitBranch size={22} className="mr-2 text-emerald-600" />
                添加流转记录
                {selectedBatch && <span className="ml-3 text-sm font-mono bg-slate-100 px-2 py-0.5 rounded">{selectedBatch}</span>}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-slate-100 rounded-lg">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">流程阶段 *</label>
                <select
                  value={form.stage}
                  onChange={e => setForm({ ...form, stage: e.target.value as ProcessRecord['stage'] })}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">请选择阶段</option>
                  {PROCESS_STAGES.map((s, i) => {
                    const currentIdx = latestStageIndex
                    const disabled = i !== currentIdx + 1
                    return (
                      <option key={s} value={s} disabled={disabled}>
                        {s}{nextStage === s ? ' (推荐)' : ''}{disabled ? ' - 顺序未到' : ''}
                      </option>
                    )
                  })}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">操作人 *</label>
                  <input value={form.operator} onChange={e => setForm({ ...form, operator: e.target.value })} className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">地点 *</label>
                  <input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
              </div>
              {form.stage === '运输' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center">
                    <Thermometer size={14} className="mr-1" />
                    温度 (°C)
                    <span className="text-xs text-slate-400 ml-2">标准 ≤ 10°C</span>
                  </label>
                  <input
                    type="number"
                    value={form.temperature}
                    onChange={e => setForm({ ...form, temperature: e.target.value })}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="4.0"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center"><Camera size={14} className="mr-1" />照片 URL</label>
                <input value={form.photoUrl} onChange={e => setForm({ ...form, photoUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center"><MessageSquare size={14} className="mr-1" />备注</label>
                <textarea rows={3} value={form.remarks} onChange={e => setForm({ ...form, remarks: e.target.value })} className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end space-x-3">
              <button onClick={() => setShowModal(false)} className="px-5 py-2.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-white transition-colors">取消</button>
              <button
                onClick={submit}
                disabled={submitting}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-lg transition-colors shadow-sm flex items-center"
              >
                {submitting && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />}
                提交记录
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
