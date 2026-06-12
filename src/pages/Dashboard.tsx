import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatDate, formatDateOnly, downloadJson } from '@/api'
import type { Product, Alert, ProcessRecord } from '@/types'
import {
  Package,
  CheckCircle2,
  AlertOctagon,
  Clock,
  TrendingUp,
  MapPin,
  BarChart3,
  AlertTriangle,
  Calendar,
  Download,
  FileText,
} from 'lucide-react'

interface Overview {
  totalBatches: number
  inStockBatches: number
  passRate: number
  avgHarvestToShelf: number
  recentAlerts: Alert[]
  unreadCount: number
  blockedCount: number
  recalledCount: number
}

interface ByCategoryItem { name: string; count: number }
interface ByFarmItem { name: string; count: number; quantity: number }
interface PassRateTrendItem { month: string; total: number; passed: number; rate: number }
interface StageProgressItem { stage: string; count: number }

const stageColors: Record<string, string> = {
  '种植': 'bg-lime-500',
  '采收': 'bg-green-500',
  '检测': 'bg-blue-500',
  '包装': 'bg-indigo-500',
  '运输': 'bg-purple-500',
  '入库': 'bg-orange-500',
  '上架': 'bg-emerald-500',
}

export default function Dashboard() {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [byCategory, setByCategory] = useState<ByCategoryItem[]>([])
  const [byFarm, setByFarm] = useState<ByFarmItem[]>([])
  const [passTrend, setPassTrend] = useState<PassRateTrendItem[]>([])
  const [stageProgress, setStageProgress] = useState<StageProgressItem[]>([])
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    setLoading(true)
    const [o, c, f, p, s] = await Promise.all([
      api.get<Overview>('/stats/overview'),
      api.get<ByCategoryItem[]>('/stats/by-category'),
      api.get<ByFarmItem[]>('/stats/by-farm'),
      api.get<PassRateTrendItem[]>('/stats/pass-rate-trend'),
      api.get<StageProgressItem[]>('/stats/stage-progress'),
    ])
    if (o.success && o.data) setOverview(o.data)
    if (c.success && c.data) setByCategory(c.data)
    if (f.success && f.data) setByFarm(f.data)
    if (p.success && p.data) setPassTrend(p.data)
    if (s.success && s.data) setStageProgress(s.data)
    setLoading(false)
  }

  useEffect(() => { loadData() }, [])

  const exportReport = async () => {
    const res = await api.get('/stats/monthly-report')
    if (res.success && res.data) {
      const d = res.data as { month: string; summary: unknown }
      downloadJson(d, `monthly-report-${d.month}.json`)
    }
  }

  const maxCategory = Math.max(1, ...byCategory.map(c => c.count))
  const maxFarm = Math.max(1, ...byFarm.map(f => f.quantity))
  const maxTrend = Math.max(1, ...passTrend.map(t => t.rate), 100)
  const maxStage = Math.max(1, ...stageProgress.map(s => s.count))

  const alertIcon = (type: string) => {
    switch (type) {
      case 'temperature': return <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center"><AlertTriangle size={20} className="text-orange-600" /></div>
      case 'shelfLife': return <div className="w-10 h-10 rounded-lg bg-yellow-100 flex items-center justify-center"><Clock size={20} className="text-yellow-600" /></div>
      case 'recall': return <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center"><AlertOctagon size={20} className="text-red-600" /></div>
      case 'quality': return <div className="w-10 h-10 rounded-lg bg-rose-100 flex items-center justify-center"><CheckCircle2 size={20} className="text-rose-600" /></div>
      default: return <div className="w-10 h-10 rounded-lg bg-slate-100"><AlertTriangle size={20} /></div>
    }
  }

  const levelBadge = (level: string) => {
    const cls = level === 'danger' ? 'bg-red-100 text-red-700 border-red-200'
      : level === 'warning' ? 'bg-yellow-100 text-yellow-700 border-yellow-200'
      : 'bg-blue-100 text-blue-700 border-blue-200'
    return <span className={`text-xs px-2 py-0.5 rounded-full border ${cls}`}>{level === 'danger' ? '严重' : level === 'warning' ? '警告' : '信息'}</span>
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin text-emerald-600"><BarChart3 size={48} /></div></div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">管理仪表盘</h2>
          <p className="text-slate-500 mt-1">农产品全链路溯源数据总览</p>
        </div>
        <button
          onClick={exportReport}
          className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors shadow-sm"
        >
          <Download size={18} />
          <span>导出月度报表</span>
        </button>
      </div>

      {overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-slate-500">总批次数</p>
                <p className="text-3xl font-bold text-slate-800 mt-2">{overview.totalBatches}</p>
                <p className="text-xs text-slate-400 mt-2">在库 {overview.inStockBatches} 批</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                <Package size={24} className="text-emerald-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-slate-500">检测合格率</p>
                <p className="text-3xl font-bold text-slate-800 mt-2">{overview.passRate}<span className="text-xl text-slate-500 ml-1">%</span></p>
                <p className="text-xs text-slate-400 mt-2">持续追踪质量安全</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                <CheckCircle2 size={24} className="text-blue-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-slate-500">采收到上架</p>
                <p className="text-3xl font-bold text-slate-800 mt-2">{overview.avgHarvestToShelf}<span className="text-xl text-slate-500 ml-1">天</span></p>
                <p className="text-xs text-slate-400 mt-2">平均流转周期</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                <Clock size={24} className="text-purple-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-slate-500">异常批次</p>
                <p className="text-3xl font-bold text-rose-600 mt-2">{overview.blockedCount + overview.recalledCount}</p>
                <p className="text-xs text-slate-400 mt-2">阻断 {overview.blockedCount} · 召回 {overview.recalledCount}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center">
                <AlertOctagon size={24} className="text-rose-600" />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-semibold text-slate-800 flex items-center">
              <TrendingUp size={20} className="mr-2 text-emerald-600" />
              检测合格率趋势
            </h3>
            <span className="text-xs text-slate-400">按月统计</span>
          </div>
          {passTrend.length > 0 ? (
            <div className="h-56 flex items-end space-x-6 px-4">
              {passTrend.map(t => (
                <div key={t.month} className="flex-1 flex flex-col items-center">
                  <div className="w-full relative flex-1 flex items-end">
                    <div
                      className="w-full bg-gradient-to-t from-emerald-500 to-emerald-400 rounded-t-lg transition-all hover:from-emerald-600 hover:to-emerald-500 relative group"
                      style={{ height: `${(t.rate / maxTrend) * 100}%` }}
                    >
                      <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-xs px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                        {t.rate}% ({t.passed}/{t.total})
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 text-xs text-slate-500">{t.month.substring(5)}</div>
                </div>
              ))}
            </div>
          ) : <div className="h-56 flex items-center justify-center text-slate-400">暂无数据</div>}
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-5 flex items-center">
            <MapPin size={20} className="mr-2 text-emerald-600" />
            各产地供货量占比
          </h3>
          <div className="space-y-4">
            {byFarm.map((f, i) => (
              <div key={f.name}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-slate-700 truncate mr-2">{f.name}</span>
                  <span className="text-slate-500 shrink-0">{f.quantity}kg</span>
                </div>
                <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      ['bg-emerald-500', 'bg-blue-500', 'bg-purple-500', 'bg-orange-500', 'bg-pink-500'][i % 5]
                    }`}
                    style={{ width: `${(f.quantity / maxFarm) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {byFarm.length === 0 && <div className="text-center text-slate-400 py-8">暂无数据</div>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-5 flex items-center">
            <Package size={20} className="mr-2 text-emerald-600" />
            各品类批次数
          </h3>
          <div className="space-y-3">
            {byCategory.map(c => (
              <div key={c.name} className="flex items-center">
                <div className="w-16 text-sm text-slate-600 shrink-0">{c.name}</div>
                <div className="flex-1 h-6 bg-slate-100 rounded-full overflow-hidden mx-3">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full flex items-center justify-end pr-2"
                    style={{ width: `${Math.max((c.count / maxCategory) * 100, c.count > 0 ? 12 : 0)}%` }}
                  >
                    {c.count > 0 && <span className="text-xs text-white font-medium">{c.count}</span>}
                  </div>
                </div>
              </div>
            ))}
            {byCategory.length === 0 && <div className="text-center text-slate-400 py-4">暂无数据</div>}
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-5 flex items-center">
            <FileText size={20} className="mr-2 text-emerald-600" />
            各环节批次分布
          </h3>
          <div className="space-y-3">
            {stageProgress.map(s => (
              <div key={s.stage} className="flex items-center">
                <div className={`w-3 h-3 rounded-full ${stageColors[s.stage]} mr-3 shrink-0`} />
                <div className="w-12 text-sm text-slate-600 shrink-0">{s.stage}</div>
                <div className="flex-1 h-5 bg-slate-100 rounded-full overflow-hidden mx-2">
                  <div
                    className={`h-full rounded-full ${stageColors[s.stage]} flex items-center justify-end pr-2`}
                    style={{ width: `${Math.max((s.count / maxStage) * 100, s.count > 0 ? 10 : 0)}%` }}
                  >
                    {s.count > 0 && <span className="text-xs text-white font-medium">{s.count}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-semibold text-slate-800 flex items-center">
              <Calendar size={20} className="mr-2 text-emerald-600" />
              近期预警事件
            </h3>
            <Link to="/alerts" className="text-xs text-emerald-600 hover:text-emerald-700">查看全部 →</Link>
          </div>
          <div className="space-y-3 max-h-72 overflow-auto">
            {overview?.recentAlerts && overview.recentAlerts.length > 0 ? overview.recentAlerts.map(a => (
              <div key={a.id} className={`flex items-start space-x-3 p-3 rounded-lg border ${a.level === 'danger' ? 'bg-red-50 border-red-100' : a.level === 'warning' ? 'bg-yellow-50 border-yellow-100' : 'bg-blue-50 border-blue-100'}`}>
                {alertIcon(a.type)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-sm text-slate-800 truncate">{a.title}</p>
                    {levelBadge(a.level)}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{a.message}</p>
                  <p className="text-xs text-slate-400 mt-1">{formatDate(a.createdAt)}</p>
                </div>
              </div>
            )) : <div className="text-center text-slate-400 py-8">暂无预警</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
