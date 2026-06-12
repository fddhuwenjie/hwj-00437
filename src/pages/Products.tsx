import { useEffect, useState } from 'react'
import { api, formatDateOnly, formatDate } from '@/api'
import type { Product, ProcessRecord } from '@/types'
import { PROCESS_STAGES } from '@/types'
import {
  Plus,
  Search,
  Sprout,
  X,
  CheckCircle2,
  AlertOctagon,
  Ban,
  AlertTriangle,
  Package,
} from 'lucide-react'

const stageColors: Record<string, string> = {
  '种植': 'bg-lime-500 text-white',
  '采收': 'bg-green-500 text-white',
  '检测': 'bg-blue-500 text-white',
  '包装': 'bg-indigo-500 text-white',
  '运输': 'bg-purple-500 text-white',
  '入库': 'bg-orange-500 text-white',
  '上架': 'bg-emerald-500 text-white',
}

export default function Products() {
  const [products, setProducts] = useState<Product[]>([])
  const [records, setRecords] = useState<Record<string, ProcessRecord[]>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [filterBlocked, setFilterBlocked] = useState<string>('all')
  const [form, setForm] = useState({
    name: '',
    category: '西红柿' as Product['category'],
    farmName: '',
    farmAddress: '',
    farmingMethod: '绿色' as Product['farmingMethod'],
    sowDate: '',
    harvestDate: '',
    shelfLifeDays: 30,
    quantity: 0,
    unit: 'kg',
    manager: '',
    managerPhone: '',
    description: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const load = async () => {
    setLoading(true)
    const res = await api.get<Product[]>('/products')
    if (res.success && res.data) {
      setProducts(res.data)
      const recMap: Record<string, ProcessRecord[]> = {}
      await Promise.all(res.data.map(async p => {
        const rr = await api.get<ProcessRecord[]>(`/process/${p.batchNumber}`)
        if (rr.success && rr.data) recMap[p.batchNumber] = rr.data
      }))
      setRecords(recMap)
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = products.filter(p => {
    const matchSearch = !search || p.batchNumber.toLowerCase().includes(search.toLowerCase()) ||
      p.name.includes(search) || p.farmName.includes(search) || p.manager.includes(search)
    const matchBlock = filterBlocked === 'all'
      ? true
      : filterBlocked === 'blocked' ? p.isBlocked
      : filterBlocked === 'recalled' ? p.isRecalled
      : !p.isBlocked && !p.isRecalled
    return matchSearch && matchBlock
  })

  const submit = async () => {
    if (!form.name || !form.farmName || !form.sowDate || !form.harvestDate || !form.manager) {
      setMessage({ type: 'error', text: '请填写必填字段' })
      return
    }
    setSubmitting(true)
    const res = await api.post<Product>('/products', form)
    setSubmitting(false)
    if (res.success) {
      setMessage({ type: 'success', text: res.message || '登记成功' })
      setShowModal(false)
      setForm({ name: '', category: '西红柿', farmName: '', farmAddress: '', farmingMethod: '绿色', sowDate: '', harvestDate: '', shelfLifeDays: 30, quantity: 0, unit: 'kg', manager: '', managerPhone: '', description: '' })
      setTimeout(() => setMessage(null), 3000)
      load()
    } else {
      setMessage({ type: 'error', text: res.error || '登记失败' })
    }
  }

  const recallProduct = async (batchNumber: string) => {
    const reason = prompt('请输入召回原因：', '产品安全问题')
    if (reason === null) return
    const res = await api.post(`/alerts/recall`, { batchNumber, reason })
    if (res.success) {
      alert(res.message || '召回成功')
      load()
    } else {
      alert(res.error)
    }
  }

  const getStage = (batch: string) => {
    const recs = records[batch] || []
    return recs.length > 0 ? recs[recs.length - 1].stage : '待启动'
  }
  const getStageIndex = (batch: string) => {
    const recs = records[batch] || []
    return recs.length - 1
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">产品登记</h2>
          <p className="text-slate-500 mt-1">录入农产品批次信息，自动生成批次编号</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center justify-center space-x-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors shadow-sm"
        >
          <Plus size={20} />
          <span>新增批次</span>
        </button>
      </div>

      {message && (
        <div className={`p-4 rounded-lg flex items-center ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {message.type === 'success' ? <CheckCircle2 size={20} className="mr-2" /> : <AlertOctagon size={20} className="mr-2" />}
          {message.text}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="搜索批次号、品名、产地、负责人..."
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
          </div>
          <div className="flex space-x-2">
            {[
              { v: 'all', label: '全部' },
              { v: 'normal', label: '正常' },
              { v: 'blocked', label: '阻断' },
              { v: 'recalled', label: '召回' },
            ].map(f => (
              <button
                key={f.v}
                onClick={() => setFilterBlocked(f.v)}
                className={`px-4 py-2.5 rounded-lg border transition-colors ${
                  filterBlocked === f.v
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">加载中...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Package size={48} className="mx-auto mb-4 opacity-30" />
            暂无产品批次
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">批次编号</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">品名</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">产地</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">种植方式</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">采收日期</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">流转进度</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">负责人</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">状态</th>
                  <th className="text-left px-5 py-3.5 text-xs font-medium text-slate-500 uppercase tracking-wider">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-mono text-sm font-medium text-emerald-700">{p.batchNumber}</div>
                      <div className="text-xs text-slate-400">{p.quantity}{p.unit}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-800">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.category}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-sm text-slate-700">{p.farmName}</div>
                      <div className="text-xs text-slate-400 truncate max-w-[200px]">{p.farmAddress}</div>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex text-xs px-2.5 py-1 rounded-full ${
                        p.farmingMethod === '有机' ? 'bg-emerald-100 text-emerald-700'
                          : p.farmingMethod === '绿色' ? 'bg-green-100 text-green-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}>{p.farmingMethod}</span>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">{formatDateOnly(p.harvestDate)}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center space-x-1">
                        {PROCESS_STAGES.map((s, i) => {
                          const currentIdx = getStageIndex(p.batchNumber)
                          const isPassed = i <= currentIdx
                          const stage = getStage(p.batchNumber)
                          return (
                            <div
                              key={s}
                              className={`group relative w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-medium transition-all ${
                                isPassed ? stageColors[s] : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {i + 1}
                              <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-xs px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
                                {s}{stage === s ? ' (当前)' : ''}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-700">{p.manager}</td>
                    <td className="px-5 py-4">
                      {p.isBlocked ? (
                        <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700 border border-red-200">
                          <Ban size={12} className="mr-1" />阻断
                        </span>
                      ) : p.isRecalled ? (
                        <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 border border-orange-200">
                          <AlertTriangle size={12} className="mr-1" />召回
                        </span>
                      ) : (
                        <span className="inline-flex items-center text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={12} className="mr-1" />正常
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {!p.isRecalled && !p.isBlocked && (
                        <button
                          onClick={() => recallProduct(p.batchNumber)}
                          className="text-xs text-orange-600 hover:text-orange-700 font-medium"
                        >
                          发起召回
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-800 flex items-center">
                <Sprout size={22} className="mr-2 text-emerald-600" />
                新增产品批次
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-slate-100 rounded-lg">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-auto space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <Field label="品名 *" value={form.name} onChange={v => setForm({ ...form, name: v })} placeholder="例：山东沙瓤西红柿" />
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">品类 *</label>
                  <select
                    value={form.category}
                    onChange={e => setForm({ ...form, category: e.target.value as Product['category'] })}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  >
                    {['西红柿', '草莓', '大米', '黄瓜', '苹果', '白菜', '胡萝卜', '葡萄'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <Field label="农场名称 *" value={form.farmName} onChange={v => setForm({ ...form, farmName: v })} placeholder="例：绿野农场" />
                <Field label="农场地址" value={form.farmAddress} onChange={v => setForm({ ...form, farmAddress: v })} placeholder="例：山东省潍坊市寿光市" />
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">种植方式</label>
                  <select
                    value={form.farmingMethod}
                    onChange={e => setForm({ ...form, farmingMethod: e.target.value as Product['farmingMethod'] })}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  >
                    <option value="有机">有机</option>
                    <option value="绿色">绿色</option>
                    <option value="常规">常规</option>
                  </select>
                </div>
                <Field label="负责人 *" value={form.manager} onChange={v => setForm({ ...form, manager: v })} placeholder="例：张农夫" />
                <Field label="播种日期 *" type="date" value={form.sowDate} onChange={v => setForm({ ...form, sowDate: v })} />
                <Field label="采收日期 *" type="date" value={form.harvestDate} onChange={v => setForm({ ...form, harvestDate: v })} />
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">数量</label>
                  <div className="flex space-x-2">
                    <input
                      type="number"
                      value={form.quantity}
                      onChange={e => setForm({ ...form, quantity: Number(e.target.value) })}
                      className="flex-1 px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    />
                    <input
                      value={form.unit}
                      onChange={e => setForm({ ...form, unit: e.target.value })}
                      className="w-24 px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      placeholder="kg"
                    />
                  </div>
                </div>
                <Field label="保质期(天)" type="number" value={String(form.shelfLifeDays)} onChange={v => setForm({ ...form, shelfLifeDays: Number(v) })} />
                <Field label="联系电话" value={form.managerPhone} onChange={v => setForm({ ...form, managerPhone: v })} placeholder="138xxxxxxxx" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">备注说明</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
                  placeholder="品种特点、注意事项等..."
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end space-x-3">
              <button
                onClick={() => setShowModal(false)}
                className="px-5 py-2.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-white transition-colors"
              >
                取消
              </button>
              <button
                onClick={submit}
                disabled={submitting}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-lg transition-colors shadow-sm flex items-center"
              >
                {submitting && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />}
                提交登记
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Field({ label, value, onChange, type = 'text', placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
      />
    </div>
  )
}
