import { useEffect, useState } from 'react'
import { api, formatDate, formatDateOnly, shortHash } from '@/api'
import type { Product, ProcessRecord, InspectionReport } from '@/types'
import { PROCESS_STAGES } from '@/types'
import {
  Search,
  QrCode,
  Clock,
  User,
  MapPin,
  Camera,
  MessageSquare,
  Thermometer,
  Lock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Shield,
  Leaf,
  Sprout,
  Ban,
  AlertOctagon,
  Package,
} from 'lucide-react'

const stageColors: Record<string, { bg: string; text: string; light: string; border: string; icon: React.ReactNode }> = {
  '种植': { bg: 'bg-lime-500', text: 'text-lime-700', light: 'bg-lime-50', border: 'border-lime-200', icon: <Sprout size={18} /> },
  '采收': { bg: 'bg-green-500', text: 'text-green-700', light: 'bg-green-50', border: 'border-green-200', icon: <Leaf size={18} /> },
  '检测': { bg: 'bg-blue-500', text: 'text-blue-700', light: 'bg-blue-50', border: 'border-blue-200', icon: <Shield size={18} /> },
  '包装': { bg: 'bg-indigo-500', text: 'text-indigo-700', light: 'bg-indigo-50', border: 'border-indigo-200', icon: <Package size={18} /> },
  '运输': { bg: 'bg-purple-500', text: 'text-purple-700', light: 'bg-purple-50', border: 'border-purple-200', icon: <Package size={18} /> },
  '入库': { bg: 'bg-orange-500', text: 'text-orange-700', light: 'bg-orange-50', border: 'border-orange-200', icon: <Package size={18} /> },
  '上架': { bg: 'bg-emerald-500', text: 'text-emerald-700', light: 'bg-emerald-50', border: 'border-emerald-200', icon: <Package size={18} /> },
}

export default function Trace() {
  const [query, setQuery] = useState('')
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [product, setProduct] = useState<Product | null>(null)
  const [records, setRecords] = useState<ProcessRecord[]>([])
  const [report, setReport] = useState<InspectionReport | null>(null)
  const [hashCheck, setHashCheck] = useState<{ valid: boolean; invalidIndex?: number } | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [activeTab, setActiveTab] = useState<'timeline' | 'hash'>('timeline')
  const [error, setError] = useState<string | null>(null)
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([])

  const search = async (batch?: string) => {
    const bn = (batch || query).trim().toUpperCase()
    if (!bn) {
      alert('请输入或扫描批次编号')
      return
    }
    setLoading(true)
    setSearched(true)
    setError(null)
    setProduct(null)
    setRecords([])
    setReport(null)
    setHashCheck(null)
    setRelatedProducts([])

    const [pr, rc, ir, hc, rel] = await Promise.all([
      api.get<Product>(`/products/${bn}`),
      api.get<ProcessRecord[]>(`/process/${bn}`),
      api.get<InspectionReport>(`/inspection/${bn}`),
      api.get<{ valid: boolean; invalidIndex?: number }>(`/process/${bn}/validate`),
      api.get<{ related: Product[] }>(`/alerts/related/${bn}`),
    ])

    setLoading(false)

    if (!pr.success || !pr.data) {
      setError(pr.error || '未找到该批次产品')
      return
    }

    setProduct(pr.data)
    if (rc.success && rc.data) setRecords(rc.data)
    if (ir.success && ir.data) setReport(ir.data)
    if (hc.success && hc.data) setHashCheck(hc.data)
    if (rel.success && rel.data && rel.data.related) setRelatedProducts(rel.data.related)
  }

  const simulateScan = () => {
    const samples = ['XHS', 'CM', 'DM', 'HG', 'PG']
    const prefix = samples[Math.floor(Math.random() * samples.length)]
    const date = '2026052' + (1 + Math.floor(Math.random() * 8))
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase()
    const code = `${prefix}${date}${rand}`
    setQuery(code)
  }

  const tempBadge = (t?: number) => {
    if (t === undefined) return null
    if (t > 10) return <span className="inline-flex items-center text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 ml-2"><Thermometer size={12} className="mr-1" />{t}°C 超标</span>
    return <span className="inline-flex items-center text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 ml-2"><Thermometer size={12} className="mr-1" />{t}°C</span>
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">溯源查询</h2>
        <p className="text-slate-500 mt-1">输入批次编号或扫描溯源码，查看完整流转链</p>
      </div>

      <div className="bg-gradient-to-br from-emerald-50 via-green-50 to-teal-50 rounded-2xl p-6 md:p-8 border border-emerald-100 shadow-sm">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center space-x-2 mb-4 text-emerald-700">
            <Shield size={24} />
            <span className="font-semibold">消费者溯源查询入口</span>
          </div>
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative">
              <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && search()}
                placeholder="请输入批次编号，如：XHS20260520XXXX"
                className="w-full pl-12 pr-4 py-4 bg-white border-2 border-emerald-200 rounded-xl focus:outline-none focus:border-emerald-500 text-lg shadow-inner"
              />
            </div>
            <button
              onClick={() => search()}
              className="flex items-center justify-center space-x-2 px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors shadow-lg shadow-emerald-200 font-semibold text-lg"
            >
              <Search size={22} />
              <span>开始溯源</span>
            </button>
            <button
              onClick={simulateScan}
              className="flex items-center justify-center space-x-2 px-6 py-4 bg-white border-2 border-emerald-200 hover:border-emerald-400 text-emerald-700 rounded-xl transition-colors"
            >
              <QrCode size={22} />
              <span>扫码模拟</span>
            </button>
          </div>
          <p className="text-center text-xs text-slate-500 mt-3">
            小提示：试试批次号 <button onClick={() => setQuery('XHS20260520')} className="text-emerald-600 underline">西红柿</button>、
            <button onClick={() => {
              setQuery('')
              setTimeout(() => search(), 50)
              setQuery('CM20260525')
            }} className="text-emerald-600 underline mx-1">草莓</button>、
            不合格的
            <button onClick={() => {
              setQuery('')
              setTimeout(() => search(), 50)
              setQuery('HG20260601')
            }} className="text-red-600 underline mx-1">黄瓜</button>
          </p>
        </div>
      </div>

      {loading && (
        <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-slate-100">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500">正在查询溯源信息...</p>
        </div>
      )}

      {!loading && error && searched && (
        <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-slate-100">
          <AlertTriangle size={48} className="mx-auto mb-4 text-amber-400" />
          <p className="text-lg font-medium text-slate-700 mb-1">查询失败</p>
          <p className="text-slate-500">{error}</p>
          <p className="text-xs text-slate-400 mt-4">请检查批次编号是否正确，或点击"扫码模拟"生成随机编号</p>
        </div>
      )}

      {!loading && product && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
            <div className={`px-6 py-5 ${product.isBlocked ? 'bg-gradient-to-r from-red-500 to-rose-500' : product.isRecalled ? 'bg-gradient-to-r from-orange-500 to-amber-500' : 'bg-gradient-to-r from-emerald-500 to-green-500'} text-white`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-2xl font-bold">{product.name}</h3>
                    <span className="font-mono text-sm bg-white/20 px-3 py-1 rounded-lg backdrop-blur-sm">{product.batchNumber}</span>
                    {product.isBlocked && <span className="inline-flex items-center text-sm px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm"><Ban size={14} className="mr-1" />已阻断流转</span>}
                    {product.isRecalled && <span className="inline-flex items-center text-sm px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm"><AlertOctagon size={14} className="mr-1" />产品召回中</span>}
                  </div>
                  <p className="mt-2 text-white/90">{product.farmName} · {product.farmAddress}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <div className="bg-white/15 backdrop-blur-sm rounded-xl px-4 py-2 text-center">
                    <div className="text-xs opacity-80">种植方式</div>
                    <div className="font-bold text-lg mt-0.5">{product.farmingMethod}</div>
                  </div>
                  <div className="bg-white/15 backdrop-blur-sm rounded-xl px-4 py-2 text-center">
                    <div className="text-xs opacity-80">数量</div>
                    <div className="font-bold text-lg mt-0.5">{product.quantity}{product.unit}</div>
                  </div>
                  <div className="bg-white/15 backdrop-blur-sm rounded-xl px-4 py-2 text-center">
                    <div className="text-xs opacity-80">保质期</div>
                    <div className="font-bold text-lg mt-0.5">{product.shelfLifeDays}天</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-5 text-sm">
              <InfoCell label="播种日期" value={formatDateOnly(product.sowDate)} />
              <InfoCell label="采收日期" value={formatDateOnly(product.harvestDate)} />
              <InfoCell label="批次负责人" value={product.manager} />
              <InfoCell label="联系电话" value={product.managerPhone} />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
            <div className="flex items-center space-x-4">
              <div className={`flex-1 flex items-center space-x-3 p-3 rounded-xl ${hashCheck ? (hashCheck.valid ? 'bg-emerald-50 border border-emerald-200' : 'bg-red-50 border border-red-200') : 'bg-slate-50 border border-slate-200'}`}>
                {hashCheck
                  ? hashCheck.valid
                    ? <><Lock size={22} className="text-emerald-600 shrink-0" /><div><div className="font-semibold text-emerald-800">哈希链验证通过</div><div className="text-xs text-emerald-600">流转记录完整，数据未被篡改</div></div></>
                    : <><AlertTriangle size={22} className="text-red-600 shrink-0" /><div><div className="font-semibold text-red-800">哈希链校验失败！</div><div className="text-xs text-red-600">第 {hashCheck.invalidIndex} 条记录可能被篡改</div></div></>
                  : <><AlertTriangle size={22} className="text-slate-400 shrink-0" /><div><div className="font-medium text-slate-600">暂无流转记录</div><div className="text-xs text-slate-500">该批次尚未开始流转</div></div></>
                }
              </div>
              <div className="flex bg-slate-100 rounded-xl p-1">
                <button
                  onClick={() => setActiveTab('timeline')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'timeline' ? 'bg-white shadow-sm text-emerald-700' : 'text-slate-500'}`}
                >时间线视图</button>
                <button
                  onClick={() => setActiveTab('hash')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'hash' ? 'bg-white shadow-sm text-emerald-700' : 'text-slate-500'}`}
                >哈希链视图</button>
              </div>
            </div>
          </div>

          {activeTab === 'timeline' ? (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
              <h4 className="font-semibold text-slate-800 mb-6 flex items-center">
                <Clock size={20} className="mr-2 text-emerald-600" />
                完整流转链时间线
                {records.length > 0 && <span className="ml-2 text-sm text-slate-400 font-normal">共 {records.length} 个环节</span>}
              </h4>
              {records.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <Clock size={40} className="mx-auto mb-3 opacity-30" />
                  该批次暂无流转记录
                </div>
              ) : (
                <div className="relative">
                  <div className="absolute left-[22px] md:left-6 top-2 bottom-2 w-1 bg-gradient-to-b from-lime-400 via-emerald-400 to-teal-500 rounded-full" />
                  {records.map((r, i) => {
                    const c = stageColors[r.stage]
                    const isExpanded = expanded[r.id]
                    const chainBroken = i > 0 && r.previousHash !== records[i - 1].hash
                    return (
                      <div key={r.id} className="relative pl-14 md:pl-16 pb-10 last:pb-0">
                        <div className={`absolute left-0 md:left-1 w-11 h-11 md:w-12 md:h-12 rounded-full ${c.bg} text-white flex items-center justify-center shadow-lg ring-4 ring-white z-10`}>
                          {c.icon}
                        </div>
                        <div className={`rounded-2xl border ${c.border} ${c.light} p-5 ${chainBroken ? 'ring-2 ring-red-400' : ''} hover:shadow-md transition-shadow`}>
                          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`text-xl font-bold ${c.text}`}>{r.stage}</span>
                                <span className="text-xs px-2.5 py-1 rounded-full bg-white text-slate-600 shadow-sm">环节 {i + 1}</span>
                                {tempBadge(r.temperature)}
                                {chainBroken && <span className="text-xs px-2.5 py-1 rounded-full bg-red-500 text-white animate-pulse">⚠ 哈希异常</span>}
                              </div>
                              <div className="flex flex-wrap items-center gap-4 mt-2.5 text-sm text-slate-600">
                                <span className="flex items-center"><Clock size={14} className="mr-1.5 text-slate-400" />{formatDate(r.operateTime)}</span>
                                <span className="flex items-center"><User size={14} className="mr-1.5 text-slate-400" />{r.operator}</span>
                                <span className="flex items-center"><MapPin size={14} className="mr-1.5 text-slate-400" />{r.location}</span>
                              </div>
                            </div>
                            <button
                              onClick={() => setExpanded(e => ({ ...e, [r.id]: !isExpanded }))}
                              className="p-2 rounded-xl hover:bg-white transition-colors text-slate-500 hover:text-slate-700"
                            >
                              {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </button>
                          </div>

                          {r.photoUrl && (
                            <div className="mb-4">
                              <img
                                src={r.photoUrl}
                                alt={r.stage}
                                className="rounded-xl w-full max-w-md h-48 object-cover shadow-md border-4 border-white"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                              />
                            </div>
                          )}

                          {r.remarks && (
                            <div className="flex items-start text-sm text-slate-700 bg-white/70 rounded-xl p-4 mb-3 border border-white">
                              <MessageSquare size={16} className="mr-3 mt-0.5 shrink-0 text-slate-400" />
                              <div>{r.remarks}</div>
                            </div>
                          )}

                          {isExpanded && (
                            <div className="bg-slate-900/95 rounded-xl p-5 text-xs font-mono text-slate-200 space-y-3">
                              <div>
                                <div className="text-emerald-400 mb-2 flex items-center">
                                  <Lock size={12} className="mr-2" />
                                  记录 {i + 1} - SHA-256 哈希
                                </div>
                                <div className="break-all bg-black/40 p-3 rounded-lg text-emerald-300">{r.hash}</div>
                              </div>
                              <div>
                                <div className="text-slate-400 mb-2">上一记录哈希链 {i === 0 ? '(创世块)' : ''}</div>
                                <div className="break-all bg-black/40 p-3 rounded-lg text-slate-400">
                                  {r.previousHash === '0' ? '0000000000000000000000000000000000000000000000000000000000000000' : r.previousHash}
                                </div>
                              </div>
                              <div className="text-slate-500 border-t border-slate-700 pt-3">
                                <div className="mb-1">计算输入：batchNumber | stage | operateTime | operator | location | previousHash</div>
                                <div className="text-slate-400 break-all">
                                  {r.batchNumber} | {r.stage} | {r.operateTime} | {r.operator} | {r.location} | {r.previousHash}
                                </div>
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
          ) : (
            <div className="bg-slate-900 rounded-xl shadow-sm border border-slate-800 p-6 overflow-x-auto">
              <h4 className="font-semibold text-emerald-400 mb-6 flex items-center">
                <Lock size={20} className="mr-2" />
                区块链哈希链详情
              </h4>
              {records.length === 0 ? (
                <div className="text-center py-16 text-slate-500">暂无数据</div>
              ) : (
                <div className="space-y-4 min-w-[800px]">
                  {records.map((r, i) => {
                    const chainBroken = i > 0 && r.previousHash !== records[i - 1].hash
                    return (
                      <div key={r.id} className={`rounded-xl p-5 border ${chainBroken ? 'bg-red-900/20 border-red-500/50' : 'bg-slate-800/50 border-slate-700'}`}>
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${stageColors[r.stage].bg} text-white`}>{i + 1}</div>
                            <div>
                              <div className="font-semibold text-white">{r.stage}</div>
                              <div className="text-xs text-slate-400">{r.operator} · {formatDate(r.operateTime)}</div>
                            </div>
                          </div>
                          {chainBroken && <span className="text-xs px-2.5 py-1 rounded-full bg-red-500 text-white animate-pulse">⚠ 哈希不匹配！</span>}
                        </div>
                        <div className="text-xs space-y-2 font-mono">
                          <div className="flex">
                            <span className="w-24 text-slate-500 shrink-0">Prev Hash:</span>
                            <span className="text-slate-400 break-all">{shortHash(r.previousHash)}</span>
                          </div>
                          <div className="flex">
                            <span className="w-24 text-slate-500 shrink-0">This Hash:</span>
                            <span className="text-emerald-400 break-all">{shortHash(r.hash)}</span>
                          </div>
                          <svg className="w-full h-6" viewBox="0 0 200 24">
                            <path d="M100 0 L100 16 L16 16" stroke={chainBroken ? '#ef4444' : '#10b981'} strokeWidth="2" fill="none" strokeDasharray={chainBroken ? '4 4' : 'none'} />
                            <polygon points={`16,16 ${chainBroken ? '26,12 26,20' : '8,10 8,22'}`} fill={chainBroken ? '#ef4444' : '#10b981'} />
                          </svg>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {report && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <h4 className="font-semibold text-slate-800 flex items-center">
                  <Shield size={20} className="mr-2 text-emerald-600" />
                  质检报告
                </h4>
                {report.overallQualified
                  ? <span className="inline-flex items-center text-sm px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200"><CheckCircle2 size={14} className="mr-1" />质检合格</span>
                  : <span className="inline-flex items-center text-sm px-3 py-1 rounded-full bg-red-100 text-red-700 border border-red-200"><XCircle size={14} className="mr-1" />质检不合格</span>
                }
              </div>
              <div className="p-6">
                <div className="flex flex-wrap gap-6 mb-4 text-sm">
                  <span><span className="text-slate-500">检测机构：</span><span className="font-medium text-slate-800">{report.agency}</span></span>
                  <span><span className="text-slate-500">检测人：</span><span className="font-medium text-slate-800">{report.inspector}</span></span>
                  <span><span className="text-slate-500">检测日期：</span><span className="font-medium text-slate-800">{formatDateOnly(report.inspectDate)}</span></span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {report.items.map((it, i) => (
                    <div key={i} className={`rounded-xl p-4 border ${it.isQualified ? 'bg-slate-50 border-slate-200' : 'bg-red-50 border-red-200'}`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-slate-800">{it.name}</span>
                        {it.isQualified ? <CheckCircle2 size={16} className="text-emerald-500" /> : <XCircle size={16} className="text-red-500" />}
                      </div>
                      <div className="text-xs text-slate-500 mb-2">
                        {it.category} · 标准 {it.standard} {it.unit}
                      </div>
                      <div className={`font-mono font-bold text-xl ${it.isQualified ? 'text-slate-800' : 'text-red-600'}`}>
                        {it.value} <span className="text-sm font-normal text-slate-400">{it.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {relatedProducts.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
              <h4 className="font-semibold text-slate-800 mb-4 flex items-center">
                <AlertOctagon size={20} className="mr-2 text-amber-500" />
                关联产品追踪 <span className="ml-2 text-xs text-slate-400 font-normal">（同产地/同品类/同负责人）</span>
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {relatedProducts.map(p => (
                  <div key={p.id} className={`rounded-xl p-4 border ${p.isBlocked ? 'bg-red-50 border-red-200' : p.isRecalled ? 'bg-orange-50 border-orange-200' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-slate-800">{p.name}</span>
                      {p.isBlocked ? <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-600">阻断</span>
                        : p.isRecalled ? <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">召回</span>
                        : null}
                    </div>
                    <div className="font-mono text-xs text-emerald-700 mb-1">{p.batchNumber}</div>
                    <div className="text-xs text-slate-500">{p.farmName}</div>
                    <button onClick={() => {
                      setQuery(p.batchNumber)
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                      setTimeout(() => search(p.batchNumber), 100)
                    }} className="mt-3 text-xs text-emerald-600 hover:text-emerald-700 font-medium">溯源查询 →</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500 mb-1">{label}</div>
      <div className="font-medium text-slate-800">{value || '-'}</div>
    </div>
  )
}
