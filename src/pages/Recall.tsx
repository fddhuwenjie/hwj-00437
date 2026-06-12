import { useState, useEffect } from 'react'
import { api, formatDate, formatDateOnly } from '@/api'
import type { Product, RecallNotification, OriginGroup } from '@/types'
import { AlertOctagon, Package, MapPin, Store, CheckCircle, Clock, X, Users, Link2, RefreshCw, AlertTriangle } from 'lucide-react'

interface RecallInfo {
  product: Product
  notifications: RecallNotification[]
  originGroup?: OriginGroup
  relatedBatches: Product[]
}

export default function Recall() {
  const [recalls, setRecalls] = useState<RecallInfo[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [showNewRecallModal, setShowNewRecallModal] = useState(false)
  const [selectedBatch, setSelectedBatch] = useState<string>('')
  const [recallReason, setRecallReason] = useState('')
  const [includeRelated, setIncludeRelated] = useState(false)
  const [showRelatedWarning, setShowRelatedWarning] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitLoading, setSubmitLoading] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const [recallsRes, productsRes] = await Promise.all([
        api.get<RecallInfo[]>('/recall'),
        api.get<Product[]>('/products?isBlocked=false&isRecalled=false'),
      ])

      if (recallsRes.success && recallsRes.data) {
        setRecalls(recallsRes.data)
      }
      if (productsRes.success && productsRes.data) {
        setProducts(productsRes.data)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (selectedBatch) {
      const product = products.find(p => p.batchNumber === selectedBatch)
      if (product?.originGroupId) {
        api.get<{ group: OriginGroup; batches: Product[] }>(`/recall/origingroups/${selectedBatch}`).then(res => {
          if (res.success && res.data && res.data.batches.length > 1) {
            setShowRelatedWarning(selectedBatch)
          } else {
            setShowRelatedWarning(null)
          }
        })
      } else {
        setShowRelatedWarning(null)
      }
    }
  }, [selectedBatch, products])

  const triggerRecall = async () => {
    if (!selectedBatch) return
    setSubmitLoading(true)
    try {
      const res = await api.post(`/products/${selectedBatch}/recall`, {
        reason: recallReason,
        includeRelated,
      })
      if (res.success) {
        setShowNewRecallModal(false)
        setSelectedBatch('')
        setRecallReason('')
        setIncludeRelated(false)
        setShowRelatedWarning(null)
        loadData()
      }
    } finally {
      setSubmitLoading(false)
    }
  }

  const confirmNotification = async (id: string) => {
    await api.put(`/recall/notifications/${id}/confirm`)
    loadData()
  }

  const selectedProduct = products.find(p => p.batchNumber === selectedBatch)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AlertOctagon className="text-red-500" size={28} />
          <div>
            <h2 className="text-xl font-semibold text-slate-800">批次关联与召回追踪</h2>
            <p className="text-sm text-slate-500">管理产品召回，追踪影响范围，自动关联同源批次</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            刷新
          </button>
          <button
            onClick={() => setShowNewRecallModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            <AlertOctagon size={16} />
            发起召回
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
          <div className="text-sm text-slate-500 mb-1">召回中批次</div>
          <div className="text-2xl font-semibold text-red-600">{recalls.length}</div>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
          <div className="text-sm text-slate-500 mb-1">涉及门店</div>
          <div className="text-2xl font-semibold text-orange-600">
            {recalls.reduce((sum, r) => sum + r.notifications.filter(n => n.type === 'store').length, 0)}
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
          <div className="text-sm text-slate-500 mb-1">涉及仓库</div>
          <div className="text-2xl font-semibold text-blue-600">
            {recalls.reduce((sum, r) => sum + r.notifications.filter(n => n.type === 'warehouse').length, 0)}
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
          <div className="text-sm text-slate-500 mb-1">召回完成率</div>
          <div className="text-2xl font-semibold text-emerald-600">
            {recalls.length > 0
              ? Math.round(
                  (recalls.reduce((sum, r) => sum + r.notifications.filter(n => n.status === 'confirmed').length, 0) /
                    Math.max(recalls.reduce((sum, r) => sum + r.notifications.length, 0), 1)) * 100
                )
              : 0}%
          </div>
        </div>
      </div>

      {recalls.length > 0 ? (
        <div className="space-y-4">
          {recalls.map(info => (
            <RecallCard
              key={info.product.batchNumber}
              info={info}
              onConfirm={confirmNotification}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <Package size={48} className="mx-auto text-slate-300 mb-4" />
          <p className="text-slate-500">暂无召回中的批次</p>
        </div>
      )}

      {showNewRecallModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                <AlertOctagon size={20} className="text-red-500" />
                发起产品召回
              </h3>
              <button
                onClick={() => {
                  setShowNewRecallModal(false)
                  setShowRelatedWarning(null)
                }}
                className="p-1 hover:bg-slate-100 rounded-lg"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">选择批次</label>
                <select
                  value={selectedBatch}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                >
                  <option value="">请选择要召回的批次</option>
                  {products.map(p => (
                    <option key={p.batchNumber} value={p.batchNumber}>
                      {p.name} - {p.batchNumber} ({p.farmName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">召回原因</label>
                <textarea
                  value={recallReason}
                  onChange={(e) => setRecallReason(e.target.value)}
                  placeholder="请输入召回原因..."
                  rows={3}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              {showRelatedWarning && selectedProduct?.originGroupId && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <Link2 size={20} className="text-amber-600 mt-0.5" />
                    <div className="flex-1">
                      <h4 className="font-medium text-amber-800">检测到同源批次组</h4>
                      <p className="text-sm text-amber-700 mt-1">
                        该批次属于 <strong>{selectedProduct.farmName}</strong> 于 <strong>{formatDateOnly(selectedProduct.harvestDate)}</strong> 采收的同源批次组。
                      </p>
                      <label className="flex items-center gap-2 mt-3">
                        <input
                          type="checkbox"
                          checked={includeRelated}
                          onChange={(e) => setIncludeRelated(e.target.checked)}
                          className="rounded text-amber-600 focus:ring-amber-500"
                        />
                        <span className="text-sm text-amber-800">同时召回该组内所有同源批次</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {selectedProduct && (
                <div className="bg-slate-50 rounded-lg p-4">
                  <h4 className="font-medium text-slate-800 mb-2">批次信息确认</h4>
                  <div className="text-sm text-slate-600 space-y-1">
                    <div>产品名称: <span className="font-medium">{selectedProduct.name}</span></div>
                    <div>批次号: <span className="font-mono">{selectedProduct.batchNumber}</span></div>
                    <div>产地: {selectedProduct.farmName}</div>
                    <div>采收日期: {formatDateOnly(selectedProduct.harvestDate)}</div>
                    <div>数量: {selectedProduct.quantity} {selectedProduct.unit}</div>
                  </div>
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowNewRecallModal(false)
                  setShowRelatedWarning(null)
                }}
                className="px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={triggerRecall}
                disabled={!selectedBatch || submitLoading}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                <AlertTriangle size={16} />
                {submitLoading ? '提交中...' : '确认召回'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function RecallCard({ info, onConfirm }: { info: RecallInfo; onConfirm: (id: string) => void }) {
  const [expanded, setExpanded] = useState(true)
  const warehouseCount = info.notifications.filter(n => n.type === 'warehouse').length
  const storeCount = info.notifications.filter(n => n.type === 'store').length
  const confirmedCount = info.notifications.filter(n => n.status === 'confirmed').length
  const pendingCount = info.notifications.length - confirmedCount

  return (
    <div className="bg-white rounded-xl shadow-sm border border-red-200 overflow-hidden">
      <div
        className="px-6 py-4 bg-red-50 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
              <AlertOctagon size={24} className="text-red-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-800">{info.product.name}</span>
                <span className="font-mono text-sm text-slate-500">{info.product.batchNumber}</span>
                {info.relatedBatches.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-amber-700 bg-amber-100 rounded-full">
                    <Link2 size={12} />
                    连带召回 {info.relatedBatches.length} 批
                  </span>
                )}
              </div>
              <div className="text-sm text-slate-500 mt-1">
                召回原因: {info.product.recallReason} · {formatDate(info.product.recallDate || '')}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="flex items-center gap-1 text-blue-600">
                <MapPin size={16} />
                <span className="font-semibold">{warehouseCount}</span>
              </div>
              <div className="text-xs text-slate-500">仓库</div>
            </div>
            <div className="text-center">
              <div className="flex items-center gap-1 text-orange-600">
                <Store size={16} />
                <span className="font-semibold">{storeCount}</span>
              </div>
              <div className="text-xs text-slate-500">门店</div>
            </div>
            <div className="text-center">
              <div className="flex items-center gap-1 text-emerald-600">
                <CheckCircle size={16} />
                <span className="font-semibold">{confirmedCount}/{info.notifications.length}</span>
              </div>
              <div className="text-xs text-slate-500">已确认</div>
            </div>
          </div>
        </div>

        <div className="mt-3">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span className="font-medium">召回进度</span>
            <span className="ml-auto">{Math.round((confirmedCount / Math.max(info.notifications.length, 1)) * 100)}%</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${(confirmedCount / Math.max(info.notifications.length, 1)) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {expanded && (
        <div className="p-6 space-y-4">
          {info.relatedBatches.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <h4 className="font-medium text-amber-800 flex items-center gap-2 mb-2">
                <Users size={16} />
                同源批次（已连带召回）
              </h4>
              <div className="flex flex-wrap gap-2">
                {info.relatedBatches.map(b => (
                  <span key={b.batchNumber} className="px-3 py-1 bg-amber-100 text-amber-800 text-sm rounded-full">
                    {b.name} - {b.batchNumber}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <h4 className="font-medium text-slate-800 mb-3">召回通知列表</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {info.notifications.map(notification => (
                <div
                  key={notification.id}
                  className={`flex items-center justify-between p-4 rounded-xl border ${
                    notification.status === 'confirmed'
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {notification.type === 'warehouse' ? (
                      <MapPin size={20} className="text-blue-500" />
                    ) : (
                      <Store size={20} className="text-orange-500" />
                    )}
                    <div>
                      <div className="font-medium text-slate-800">{notification.name}</div>
                      <div className="text-xs text-slate-500">
                        {notification.type === 'warehouse' ? '仓库' : '门店'} · {formatDate(notification.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {notification.status === 'confirmed' ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-emerald-700 bg-emerald-100 rounded-full">
                        <CheckCircle size={12} />
                        已确认
                      </span>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onConfirm(notification.id)
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-full hover:bg-slate-50"
                      >
                        <Clock size={12} />
                        待确认
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
