import { useEffect, useState } from 'react'
import { api, formatDate, formatDateOnly } from '@/api'
import type { Alert, Product } from '@/types'
import {
  AlertTriangle,
  Thermometer,
  Clock,
  AlertOctagon,
  CheckCircle2,
  ShieldAlert,
  Bell,
  BellOff,
  Search,
  Check,
  RefreshCw,
  Eye,
  Ban,
  Package,
} from 'lucide-react'

const typeMeta: Record<string, { label: string; icon: React.ReactNode; bg: string; border: string; text: string }> = {
  temperature: { label: '温度异常', icon: <Thermometer size={18} />, bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700' },
  shelfLife: { label: '保质期提醒', icon: <Clock size={18} />, bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700' },
  recall: { label: '召回通知', icon: <AlertOctagon size={18} />, bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700' },
  quality: { label: '质检不合格', icon: <ShieldAlert size={18} />, bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700' },
}

const levelMeta: Record<string, { label: string; bg: string; text: string; border: string }> = {
  info: { label: '信息', bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200' },
  warning: { label: '警告', bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200' },
  danger: { label: '严重', bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200' },
}

export default function Alerts({ onRefresh }: { onRefresh?: () => void }) {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [filterType, setFilterType] = useState<string>('all')
  const [filterLevel, setFilterLevel] = useState<string>('all')
  const [filterRead, setFilterRead] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [recallBatch, setRecallBatch] = useState('')
  const [showRecallModal, setShowRecallModal] = useState(false)
  const [recallReason, setRecallReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    const [a, p] = await Promise.all([
      api.get<Alert[]>('/alerts'),
      api.get<Product[]>('/products'),
    ])
    if (a.success && a.data) setAlerts(a.data)
    if (p.success && p.data) setProducts(p.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = alerts.filter(a => {
    const matchType = filterType === 'all' || a.type === filterType
    const matchLevel = filterLevel === 'all' || a.level === filterLevel
    const matchRead = filterRead === 'all' || (filterRead === 'read' ? a.isRead : !a.isRead)
    const matchSearch = !search ||
      a.batchNumber.toLowerCase().includes(search.toLowerCase()) ||
      a.title.includes(search) ||
      a.message.includes(search)
    return matchType && matchLevel && matchRead && matchSearch
  })

  const stats = {
    total: alerts.length,
    unread: alerts.filter(a => !a.isRead).length,
    danger: alerts.filter(a => a.level === 'danger').length,
    temperature: alerts.filter(a => a.type === 'temperature').length,
    shelfLife: alerts.filter(a => a.type === 'shelfLife').length,
    quality: alerts.filter(a => a.type === 'quality').length,
    recall: alerts.filter(a => a.type === 'recall').length,
  }

  const markAllRead = async () => {
    const unread = alerts.filter(a => !a.isRead)
    await Promise.all(unread.map(a => api.put(`/alerts/${a.id}/read`)))
    load()
    onRefresh?.()
  }

  const markRead = async (id: string) => {
    await api.put(`/alerts/${id}/read`)
    load()
    onRefresh?.()
  }

  const checkShelfLife = async () => {
    setActionLoading(true)
    const res = await api.post('/alerts/check-shelf-life')
    if (res.success) alert(res.message)
    setActionLoading(false)
    load()
    onRefresh?.()
  }

  const doRecall = async () => {
    if (!recallBatch) {
      alert('请选择批次')
      return
    }
    setActionLoading(true)
    const res = await api.post('/alerts/recall', { batchNumber: recallBatch, reason: recallReason })
    setActionLoading(false)
    if (res.success) {
      alert(res.message)
      setShowRecallModal(false)
      setRecallBatch('')
      setRecallReason('')
      load()
      onRefresh?.()
    } else {
      alert(res.error)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">预警系统</h2>
          <p className="text-slate-500 mt-1">温度异常、保质期提醒、召回、质检预警综合管理</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={checkShelfLife}
            disabled={actionLoading}
            className="flex items-center space-x-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 text-white rounded-lg transition-colors shadow-sm"
          >
            <Clock size={18} />
            <span>检查保质期</span>
          </button>
          <button
            onClick={() => setShowRecallModal(true)}
            className="flex items-center space-x-2 px-4 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors shadow-sm"
          >
            <AlertOctagon size={18} />
            <span>发起产品召回</span>
          </button>
          <button
            onClick={() => { load(); onRefresh?.() }}
            className="flex items-center space-x-2 px-4 py-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-lg transition-colors"
          >
            <RefreshCw size={18} />
            <span>刷新</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard label="预警总数" value={stats.total} icon={<Bell size={20} />} color="from-slate-500 to-slate-600" />
        <StatCard label="未读预警" value={stats.unread} icon={<BellOff size={20} />} color="from-blue-500 to-blue-600" />
        <StatCard label="严重事件" value={stats.danger} icon={<AlertOctagon size={20} />} color="from-red-500 to-red-600" />
        <StatCard label="温度异常" value={stats.temperature} icon={<Thermometer size={20} />} color="from-orange-500 to-orange-600" />
        <StatCard label="保质期提醒" value={stats.shelfLife} icon={<Clock size={20} />} color="from-yellow-500 to-amber-500" />
        <StatCard label="质检不合格" value={stats.quality} icon={<ShieldAlert size={20} />} color="from-rose-500 to-rose-600" />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="flex-1 relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="搜索批次号、标题、内容..."
              className="w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
              <option value="all">全部类型</option>
              <option value="temperature">温度异常</option>
              <option value="shelfLife">保质期</option>
              <option value="quality">质检不合格</option>
              <option value="recall">召回通知</option>
            </select>
            <select value={filterLevel} onChange={e => setFilterLevel(e.target.value)} className="px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
              <option value="all">全部级别</option>
              <option value="info">信息</option>
              <option value="warning">警告</option>
              <option value="danger">严重</option>
            </select>
            <select value={filterRead} onChange={e => setFilterRead(e.target.value)} className="px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
              <option value="all">全部状态</option>
              <option value="unread">未读</option>
              <option value="read">已读</option>
            </select>
            <button
              onClick={markAllRead}
              disabled={stats.unread === 0}
              className="flex items-center space-x-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white rounded-lg transition-colors text-sm"
            >
              <Check size={16} />
              <span>全部已读</span>
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-slate-100 text-slate-400">加载中...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl p-16 text-center shadow-sm border border-slate-100">
            <CheckCircle2 size={56} className="mx-auto mb-4 text-emerald-300" />
            <p className="text-lg font-medium text-slate-700 mb-1">一切正常</p>
            <p className="text-slate-500">暂无符合条件的预警</p>
          </div>
        ) : (
          filtered.map(a => {
            const tm = typeMeta[a.type] || typeMeta.quality
            const lm = levelMeta[a.level] || levelMeta.info
            const product = products.find(p => p.batchNumber === a.batchNumber)
            return (
              <div
                key={a.id}
                className={`bg-white rounded-xl shadow-sm border p-5 transition-all ${tm.border} ${!a.isRead ? 'ring-2 ring-emerald-100' : ''}`}
              >
                <div className="flex items-start gap-4">
                  <div className={`w-14 h-14 rounded-xl ${tm.bg} flex items-center justify-center shrink-0 ${tm.text}`}>
                    {tm.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                      <div className="flex items-center flex-wrap gap-2">
                        <h4 className="font-semibold text-slate-800 text-lg">{a.title}</h4>
                        <span className={`text-xs px-2.5 py-1 rounded-full border ${lm.bg} ${lm.text} ${lm.border}`}>{lm.label}</span>
                        <span className={`text-xs px-2.5 py-1 rounded-full border ${tm.bg} ${tm.text} ${tm.border}`}>{tm.label}</span>
                        {!a.isRead && <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500 text-white animate-pulse">新</span>}
                      </div>
                      <span className="text-xs text-slate-400 whitespace-nowrap">{formatDate(a.createdAt)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm mb-3">
                      <div className="flex items-center space-x-2 bg-slate-50 px-3 py-1.5 rounded-lg">
                        <Package size={14} className="text-slate-400" />
                        <span className="font-mono font-medium text-emerald-700">{a.batchNumber}</span>
                        {product && <span className="text-slate-500">· {product.name}</span>}
                        {product?.isBlocked && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-600">已阻断</span>}
                        {product?.isRecalled && <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">召回中</span>}
                      </div>
                      {a.relatedStage && (
                        <div className="text-xs text-slate-500">
                          相关环节：<span className="font-medium text-slate-700">{a.relatedStage}</span>
                        </div>
                      )}
                    </div>
                    <p className="text-slate-600 leading-relaxed">{a.message}</p>
                    <div className="mt-4 flex items-center justify-end space-x-2">
                      {!a.isRead && (
                        <button
                          onClick={() => markRead(a.id)}
                          className="flex items-center space-x-1.5 text-sm px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition-colors"
                        >
                          <Eye size={14} />
                          <span>标记已读</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {showRecallModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-red-50 flex items-center">
              <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center text-red-600 mr-4 shrink-0">
                <AlertOctagon size={24} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-red-900">发起产品召回</h3>
                <p className="text-sm text-red-700">此操作将标记批次为召回状态，并通知所有下游环节</p>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
                <strong>请注意：</strong>产品召回为严肃操作，标记后批次将持续显示召回状态，影响溯源查询结果。
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">选择召回批次 *</label>
                <select
                  value={recallBatch}
                  onChange={e => setRecallBatch(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="">请选择批次</option>
                  {products.filter(p => !p.isRecalled && !p.isBlocked).map(p => (
                    <option key={p.batchNumber} value={p.batchNumber}>
                      {p.batchNumber} - {p.name} ({p.farmName}, {p.quantity}{p.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">召回原因</label>
                <textarea
                  rows={3}
                  value={recallReason}
                  onChange={e => setRecallReason(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                  placeholder="请详细说明召回原因，如：产品安全问题、疑似污染、包装错误等..."
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end space-x-3">
              <button
                onClick={() => { setShowRecallModal(false); setRecallBatch(''); setRecallReason('') }}
                className="px-5 py-2.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-white transition-colors"
              >
                取消
              </button>
              <button
                onClick={doRecall}
                disabled={actionLoading || !recallBatch}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white rounded-lg transition-colors shadow-sm flex items-center"
              >
                {actionLoading && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />}
                <AlertOctagon size={16} className="mr-2" />
                确认召回
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  return (
    <div className={`rounded-xl p-4 bg-gradient-to-br ${color} text-white shadow-sm`}>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-sm text-white/80">{label}</div>
          <div className="text-2xl font-bold mt-1">{value}</div>
        </div>
        <div className="w-10 h-10 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center">
          {icon}
        </div>
      </div>
    </div>
  )
}
