import { useEffect, useState } from 'react'
import { api, formatDateOnly, formatDate, downloadJson } from '@/api'
import type { Product, InspectionReport, InspectionItem } from '@/types'
import {
  ClipboardCheck,
  Plus,
  X,
  Search,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  AlertTriangle,
  FileText,
  Building2,
  User,
  Calendar,
  Ban,
  Download,
  Package,
} from 'lucide-react'

export default function Inspection() {
  const [products, setProducts] = useState<Product[]>([])
  const [reports, setReports] = useState<Record<string, InspectionReport>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [selectedBatch, setSelectedBatch] = useState('')
  const [form, setForm] = useState({
    agency: '',
    inspector: '',
    inspectDate: new Date().toISOString().substring(0, 10),
    items: [] as (InspectionItem & { _id: string })[],
  })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [detail, setDetail] = useState<InspectionReport | null>(null)

  const load = async () => {
    setLoading(true)
    const res = await api.get<Product[]>('/products')
    if (res.success && res.data) {
      setProducts(res.data)
      const rmap: Record<string, InspectionReport> = {}
      await Promise.all(res.data.map(async p => {
        const rr = await api.get<InspectionReport>(`/inspection/${p.batchNumber}`)
        if (rr.success && rr.data) rmap[p.batchNumber] = rr.data
      }))
      setReports(rmap)
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = products.filter(p =>
    !search || p.batchNumber.toLowerCase().includes(search.toLowerCase()) ||
    p.name.includes(search)
  )

  const addItem = () => {
    setForm(f => ({
      ...f,
      items: [...f.items, {
        _id: Math.random().toString(36).slice(2),
        name: '',
        category: '农残',
        value: 0,
        standard: '',
        unit: '',
        isQualified: true,
      }]
    }))
  }

  const updateItem = (id: string, patch: Partial<InspectionItem>) => {
    setForm(f => ({
      ...f,
      items: f.items.map(it => it._id === id ? { ...it, ...patch } : it)
    }))
  }

  const removeItem = (id: string) => {
    setForm(f => ({ ...f, items: f.items.filter(it => it._id !== id) }))
  }

  const quickFill = () => {
    setForm(f => ({
      ...f,
      items: [
        { _id: 'q1', name: '敌敌畏', category: '农残', value: 0.01, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
        { _id: 'q2', name: '乐果', category: '农残', value: 0, standard: '≤0.02', unit: 'mg/kg', isQualified: true },
        { _id: 'q3', name: '铅(Pb)', category: '重金属', value: 0.08, standard: '≤0.1', unit: 'mg/kg', isQualified: true },
        { _id: 'q4', name: '镉(Cd)', category: '重金属', value: 0.03, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
        { _id: 'q5', name: '大肠菌群', category: '微生物', value: 80, standard: '≤100', unit: 'CFU/g', isQualified: true },
      ]
    }))
  }

  const submit = async () => {
    if (!selectedBatch || !form.agency || !form.inspector || !form.inspectDate || form.items.length === 0) {
      setMessage({ type: 'error', text: '请填写检测机构、检测人、日期并添加至少一项检测项目' })
      return
    }
    const items = form.items.map(({ _id, ...rest }) => {
      if (rest.standard.startsWith('≤')) {
        try {
          const std = parseFloat(rest.standard.replace('≤', '').trim())
          const v = typeof rest.value === 'string' ? parseFloat(rest.value) : rest.value
          rest.isQualified = !isNaN(std) && !isNaN(v) && v <= std
        } catch { /* keep */ }
      }
      return rest
    })
    setSubmitting(true)
    const res = await api.post<InspectionReport>('/inspection', {
      batchNumber: selectedBatch,
      agency: form.agency,
      inspector: form.inspector,
      inspectDate: form.inspectDate,
      items,
    })
    setSubmitting(false)
    if (res.success) {
      setMessage({ type: 'success', text: res.message || '检测报告录入成功' })
      setShowModal(false)
      setForm({ agency: '', inspector: '', inspectDate: new Date().toISOString().substring(0, 10), items: [] })
      setSelectedBatch('')
      setTimeout(() => setMessage(null), 4000)
      load()
    } else {
      setMessage({ type: 'error', text: res.error || '录入失败' })
    }
  }

  const openReport = (r: InspectionReport) => setDetail(r)

  const catColor = (c: InspectionItem['category']) => {
    if (c === '农残') return 'bg-green-100 text-green-700'
    if (c === '重金属') return 'bg-yellow-100 text-yellow-700'
    return 'bg-blue-100 text-blue-700'
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">质检管理</h2>
          <p className="text-slate-500 mt-1">检测报告录入，不合格批次自动阻断流转</p>
        </div>
        <button
          onClick={() => {
            setSelectedBatch('')
            setForm({ agency: '', inspector: '', inspectDate: new Date().toISOString().substring(0, 10), items: [] })
            setShowModal(true)
          }}
          className="flex items-center justify-center space-x-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors shadow-sm"
        >
          <Plus size={20} />
          <span>录入检测报告</span>
        </button>
      </div>

      {message && (
        <div className={`p-4 rounded-lg flex items-center ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {message.type === 'success' ? <CheckCircle2 size={20} className="mr-2" /> : <AlertOctagon size={20} className="mr-2" />}
          {message.text}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索批次号、品名..."
            className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">加载中...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Package size={48} className="mx-auto mb-4 opacity-30" />
            暂无批次
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase">批次编号</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase">品名</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase">产地</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase">检测状态</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase">检测机构</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase">检测日期</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase">批次状态</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(p => {
                  const r = reports[p.batchNumber]
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-4 font-mono text-sm font-medium text-emerald-700">{p.batchNumber}</td>
                      <td className="px-5 py-4">
                        <div className="font-medium text-slate-800">{p.name}</div>
                        <div className="text-xs text-slate-500">{p.category}</div>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">{p.farmName}</td>
                      <td className="px-5 py-4">
                        {r
                          ? r.overallQualified
                            ? <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700"><CheckCircle2 size={12} className="mr-1" />合格</span>
                            : <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700"><XCircle size={12} className="mr-1" />不合格</span>
                          : <span className="text-xs text-slate-400">未检测</span>
                        }
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">{r ? r.agency : '-'}</td>
                      <td className="px-5 py-4 text-sm text-slate-600">{r ? formatDateOnly(r.inspectDate) : '-'}</td>
                      <td className="px-5 py-4">
                        {p.isBlocked
                          ? <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700 border border-red-200"><Ban size={12} className="mr-1" />已阻断</span>
                          : p.isRecalled
                          ? <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-orange-100 text-orange-700"><AlertTriangle size={12} className="mr-1" />召回</span>
                          : <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">正常</span>
                        }
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex space-x-3 text-sm">
                          {r && (
                            <button onClick={() => openReport(r)} className="text-emerald-600 hover:text-emerald-700 font-medium">
                              查看报告
                            </button>
                          )}
                          {!r && (
                            <button
                              onClick={() => { setSelectedBatch(p.batchNumber); setShowModal(true) }}
                              className="text-blue-600 hover:text-blue-700 font-medium"
                            >
                              录入
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-lg font-semibold text-slate-800 flex items-center">
                <ClipboardCheck size={22} className="mr-2 text-emerald-600" />
                录入检测报告
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-slate-100 rounded-lg">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-auto space-y-5 flex-1">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">产品批次 *</label>
                <select
                  value={selectedBatch}
                  onChange={e => setSelectedBatch(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">请选择批次</option>
                  {products.filter(p => !reports[p.batchNumber] && !p.isBlocked).map(p => (
                    <option key={p.batchNumber} value={p.batchNumber}>{p.batchNumber} - {p.name} ({p.farmName})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-1">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center"><Building2 size={14} className="mr-1" />检测机构 *</label>
                  <input value={form.agency} onChange={e => setForm({ ...form, agency: e.target.value })} placeholder="农产品检测中心" className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center"><User size={14} className="mr-1" />检测人 *</label>
                  <input value={form.inspector} onChange={e => setForm({ ...form, inspector: e.target.value })} className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center"><Calendar size={14} className="mr-1" />检测日期 *</label>
                  <input type="date" value={form.inspectDate} onChange={e => setForm({ ...form, inspectDate: e.target.value })} className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-slate-800">检测项目 *</h4>
                  <div className="flex space-x-2">
                    <button onClick={quickFill} className="text-xs text-blue-600 hover:text-blue-700 px-3 py-1.5 border border-blue-200 rounded-lg hover:bg-blue-50">快速填充示例</button>
                    <button onClick={addItem} className="text-xs text-emerald-600 hover:text-emerald-700 px-3 py-1.5 border border-emerald-200 rounded-lg hover:bg-emerald-50 flex items-center"><Plus size={14} className="mr-1" />添加项目</button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-slate-50 rounded-lg text-xs font-medium text-slate-500">
                    <div className="col-span-3">项目名称</div>
                    <div className="col-span-2">类别</div>
                    <div className="col-span-2">检测值</div>
                    <div className="col-span-2">标准值</div>
                    <div className="col-span-1">单位</div>
                    <div className="col-span-1 text-center">判定</div>
                    <div className="col-span-1"></div>
                  </div>
                  {form.items.length === 0 && (
                    <div className="py-8 text-center text-slate-400 text-sm border-2 border-dashed border-slate-200 rounded-lg">
                      点击"添加项目"或"快速填充示例"开始
                    </div>
                  )}
                  {form.items.map(it => (
                    <div key={it._id} className="grid grid-cols-12 gap-2 px-2 py-2 items-center border border-slate-100 rounded-lg hover:bg-slate-50">
                      <input
                        value={it.name}
                        onChange={e => updateItem(it._id, { name: e.target.value })}
                        placeholder="敌敌畏"
                        className="col-span-3 px-2 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <select
                        value={it.category}
                        onChange={e => updateItem(it._id, { category: e.target.value as InspectionItem['category'] })}
                        className="col-span-2 px-2 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="农残">农残</option>
                        <option value="重金属">重金属</option>
                        <option value="微生物">微生物</option>
                      </select>
                      <input
                        value={String(it.value)}
                        onChange={e => updateItem(it._id, { value: isNaN(parseFloat(e.target.value)) ? e.target.value : parseFloat(e.target.value) })}
                        className="col-span-2 px-2 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <input
                        value={it.standard}
                        onChange={e => updateItem(it._id, { standard: e.target.value })}
                        placeholder="≤0.05"
                        className="col-span-2 px-2 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <input
                        value={it.unit}
                        onChange={e => updateItem(it._id, { unit: e.target.value })}
                        placeholder="mg/kg"
                        className="col-span-1 px-2 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <div className="col-span-1 flex justify-center">
                        {it.isQualified
                          ? <CheckCircle2 size={18} className="text-emerald-500" />
                          : <XCircle size={18} className="text-red-500" />
                        }
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button onClick={() => removeItem(it._id)} className="p-1 text-slate-400 hover:text-red-500">
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end space-x-3 shrink-0">
              <button onClick={() => setShowModal(false)} className="px-5 py-2.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-white transition-colors">取消</button>
              <button
                onClick={submit}
                disabled={submitting}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-lg transition-colors shadow-sm flex items-center"
              >
                {submitting && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />}
                提交报告
              </button>
            </div>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4" onClick={() => setDetail(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-lg font-semibold text-slate-800 flex items-center">
                <FileText size={22} className="mr-2 text-emerald-600" />
                检测报告详情
                {detail.overallQualified
                  ? <span className="ml-3 inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700"><CheckCircle2 size={12} className="mr-1" />总体合格</span>
                  : <span className="ml-3 inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700"><XCircle size={12} className="mr-1" />总体不合格</span>
                }
              </h3>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => downloadJson(detail, `report-${detail.batchNumber}.json`)}
                  className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center"
                  title="下载报告"
                >
                  <Download size={18} />
                </button>
                <button onClick={() => setDetail(null)} className="p-2 hover:bg-slate-100 rounded-lg">
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-auto space-y-5 flex-1">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-slate-500">批次编号：</span><span className="font-mono font-semibold text-emerald-700">{detail.batchNumber}</span></div>
                <div><span className="text-slate-500">检测机构：</span><span className="text-slate-800 font-medium">{detail.agency}</span></div>
                <div><span className="text-slate-500">检测人：</span><span className="text-slate-800">{detail.inspector}</span></div>
                <div><span className="text-slate-500">检测日期：</span><span className="text-slate-800">{formatDateOnly(detail.inspectDate)}</span></div>
              </div>

              <div>
                <h4 className="font-semibold text-slate-800 mb-3">检测项目明细</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="text-left px-4 py-3 text-xs font-medium text-slate-500">项目</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-slate-500">类别</th>
                        <th className="text-right px-4 py-3 text-xs font-medium text-slate-500">检测值</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-slate-500">标准</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-slate-500">单位</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-slate-500">判定</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detail.items.map((it, i) => (
                        <tr key={i} className={!it.isQualified ? 'bg-red-50' : ''}>
                          <td className="px-4 py-3 font-medium text-slate-800">{it.name}</td>
                          <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded ${catColor(it.category)}`}>{it.category}</span></td>
                          <td className={`px-4 py-3 text-right font-mono ${!it.isQualified ? 'text-red-600 font-bold' : 'text-slate-700'}`}>{it.value}</td>
                          <td className="px-4 py-3 text-center text-slate-500 font-mono">{it.standard}</td>
                          <td className="px-4 py-3 text-slate-500">{it.unit}</td>
                          <td className="px-4 py-3 text-center">
                            {it.isQualified
                              ? <span className="inline-flex items-center text-emerald-600"><CheckCircle2 size={16} /></span>
                              : <span className="inline-flex items-center text-red-600"><XCircle size={16} /></span>
                            }
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
