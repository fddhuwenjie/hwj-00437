import { useState, useEffect, useRef } from 'react'
import { api, formatDateOnly } from '@/api'
import type { Product, TraceCode } from '@/types'
import { drawQRCode } from '@/utils/qrcode'
import { QrCode, Printer, Download, CheckSquare, Square, RefreshCw } from 'lucide-react'

interface ProductWithTrace extends Omit<Product, 'traceCode'> {
  traceCodeObj?: TraceCode
}

export default function TraceCodes() {
  const [products, setProducts] = useState<ProductWithTrace[]>([])
  const [selectedBatches, setSelectedBatches] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [showPrintPreview, setShowPrintPreview] = useState(false)
  const printCanvasRefs = useRef<Map<string, HTMLCanvasElement>>(new Map())

  const loadData = async () => {
    setLoading(true)
    try {
      const [productsRes, traceCodesRes] = await Promise.all([
        api.get<Product[]>('/products'),
        api.get<TraceCode[]>('/tracecodes'),
      ])

      if (productsRes.success && productsRes.data) {
        const traceMap = new Map(
          (traceCodesRes.data || []).map(t => [t.batchNumber, t])
        )
        const merged = productsRes.data.map(p => ({
          ...p,
          traceCodeObj: traceMap.get(p.batchNumber),
        }))
        setProducts(merged)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const toggleBatch = (batchNumber: string) => {
    const newSelected = new Set(selectedBatches)
    if (newSelected.has(batchNumber)) {
      newSelected.delete(batchNumber)
    } else {
      newSelected.add(batchNumber)
    }
    setSelectedBatches(newSelected)
  }

  const selectAll = () => {
    const eligible = products.filter(p => !p.traceCodeObj && !p.isBlocked)
    if (eligible.length === selectedBatches.size) {
      setSelectedBatches(new Set())
    } else {
      setSelectedBatches(new Set(eligible.map(p => p.batchNumber)))
    }
  }

  const generateSingle = async (batchNumber: string) => {
    const res = await api.post<TraceCode>(`/tracecodes/generate/${batchNumber}`)
    if (res.success) {
      loadData()
    }
    return res
  }

  const generateBatch = async () => {
    if (selectedBatches.size === 0) return
    const res = await api.post<TraceCode[]>('/tracecodes/generate/batch', {
      batchNumbers: Array.from(selectedBatches),
    })
    if (res.success) {
      setSelectedBatches(new Set())
      loadData()
    }
    return res
  }

  useEffect(() => {
    if (showPrintPreview) {
      setTimeout(() => {
        products.forEach(p => {
          if (p.traceCodeObj) {
            const canvas = printCanvasRefs.current.get(p.traceCodeObj.code)
            if (canvas) {
              drawQRCode(canvas, p.traceCodeObj.code, 120, 4)
            }
          }
        })
      }, 100)
    }
  }, [showPrintPreview, products])

  const eligibleProducts = products.filter(p => !p.traceCodeObj && !p.isBlocked)
  const generatedProducts = products.filter(p => p.traceCodeObj)

  const printLabels = () => {
    window.print()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <QrCode className="text-emerald-600" size={28} />
          <div>
            <h2 className="text-xl font-semibold text-slate-800">溯源码管理</h2>
            <p className="text-sm text-slate-500">生成并管理产品溯源二维码，支持批量打印</p>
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
          {selectedBatches.size > 0 && (
            <button
              onClick={generateBatch}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              <QrCode size={16} />
              批量生成 ({selectedBatches.size})
            </button>
          )}
          {generatedProducts.length > 0 && (
            <button
              onClick={() => setShowPrintPreview(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Printer size={16} />
              打印预览
            </button>
          )}
        </div>
      </div>

      {eligibleProducts.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-medium text-slate-800">待生成溯源码</h3>
            <button
              onClick={selectAll}
              className="flex items-center gap-2 text-sm text-emerald-600 hover:text-emerald-700"
            >
              {selectedBatches.size === eligibleProducts.length ? (
                <><CheckSquare size={16} /> 取消全选</>
              ) : (
                <><Square size={16} /> 全选 ({eligibleProducts.length})</>
              )}
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {eligibleProducts.map(product => (
              <div
                key={product.batchNumber}
                className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => toggleBatch(product.batchNumber)}
                    className="text-slate-400 hover:text-emerald-600"
                  >
                    {selectedBatches.has(product.batchNumber) ? (
                      <CheckSquare size={20} className="text-emerald-600" />
                    ) : (
                      <Square size={20} />
                    )}
                  </button>
                  <div>
                    <div className="font-medium text-slate-800">{product.name}</div>
                    <div className="text-sm text-slate-500">
                      批次: {product.batchNumber} · {product.farmName} · 采收: {formatDateOnly(product.harvestDate)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => generateSingle(product.batchNumber)}
                  disabled={loading}
                  className="px-4 py-1.5 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
                >
                  生成溯源码
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {generatedProducts.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-medium text-slate-800">已生成溯源码 ({generatedProducts.length})</h3>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {generatedProducts.map(product => (
              <TraceCodeCard key={product.batchNumber} product={product} />
            ))}
          </div>
        </div>
      )}

      {showPrintPreview && (
        <PrintPreviewModal
          products={generatedProducts}
          canvasRefs={printCanvasRefs}
          onClose={() => setShowPrintPreview(false)}
          onPrint={printLabels}
        />
      )}

      <style>{`
        @media print {
          body > *:not(.print-container) {
            display: none !important;
          }
          .print-container {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            z-index: 9999;
            background: white;
          }
        }
      `}</style>
    </div>
  )
}

function TraceCodeCard({ product }: { product: ProductWithTrace }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [qrReady, setQrReady] = useState(false)

  useEffect(() => {
    if (product.traceCodeObj && canvasRef.current && !qrReady) {
      drawQRCode(canvasRef.current, product.traceCodeObj.code, 150, 8)
      setQrReady(true)
    }
  }, [product.traceCodeObj, qrReady])

  const downloadQR = () => {
    if (!canvasRef.current || !product.traceCodeObj) return
    const url = canvasRef.current.toDataURL('image/png')
    const a = document.createElement('a')
    a.href = url
    a.download = `${product.traceCodeObj.code}.png`
    a.click()
  }

  if (!product.traceCodeObj) return null

  return (
    <div className="bg-slate-50 rounded-xl p-5 flex flex-col items-center border border-slate-200">
      <canvas
        ref={canvasRef}
        className="mb-4 bg-white rounded-lg shadow-sm"
        style={{ width: 150, height: 150 }}
      />
      <div className="text-center space-y-1">
        <div className="font-mono text-sm font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
          {product.traceCodeObj.code}
        </div>
        <div className="font-medium text-slate-800">{product.name}</div>
        <div className="text-xs text-slate-500">批次: {product.batchNumber}</div>
        <div className="text-xs text-slate-500">产地: {product.farmName}</div>
        <div className="text-xs text-slate-500">采收: {formatDateOnly(product.harvestDate)}</div>
      </div>
      <button
        onClick={downloadQR}
        className="mt-4 flex items-center gap-2 px-4 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-white transition-colors"
      >
        <Download size={14} />
        下载二维码
      </button>
    </div>
  )
}

function PrintPreviewModal({
  products,
  canvasRefs,
  onClose,
  onPrint,
}: {
  products: ProductWithTrace[]
  canvasRefs: React.MutableRefObject<Map<string, HTMLCanvasElement>>
  onClose: () => void
  onPrint: () => void
}) {
  const pages: ProductWithTrace[][] = []
  for (let i = 0; i < products.length; i += 4) {
    pages.push(products.slice(i, i + 4))
  }

  const setCanvasRef = (code: string) => (el: HTMLCanvasElement | null) => {
    if (el) canvasRefs.current.set(code, el)
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 print-container">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl max-h-[90vh] overflow-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
          <h3 className="text-lg font-semibold text-slate-800">打印预览 - 每页4个标签</h3>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              关闭
            </button>
            <button
              onClick={onPrint}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
            >
              <Printer size={16} />
              打印
            </button>
          </div>
        </div>

        <div className="p-6 space-y-8">
          {pages.map((pageProducts, pageIndex) => (
            <div
              key={pageIndex}
              className="border-2 border-dashed border-slate-300 rounded-xl p-6"
            >
              <div className="text-xs text-slate-400 text-right mb-4">第 {pageIndex + 1} 页 / 共 {pages.length} 页</div>
              <div className="grid grid-cols-2 gap-6">
                {pageProducts.map(product => (
                  product.traceCodeObj && (
                    <div
                      key={product.traceCodeObj.code}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex gap-4 items-center"
                    >
                      <canvas
                        ref={setCanvasRef(product.traceCodeObj.code)}
                        className="flex-shrink-0 bg-white rounded-lg"
                        style={{ width: 120, height: 120 }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-mono text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded inline-block mb-2">
                          {product.traceCodeObj.code}
                        </div>
                        <div className="font-bold text-slate-800 truncate">{product.name}</div>
                        <div className="text-xs text-slate-500 mt-1">
                          <div>批次: {product.batchNumber}</div>
                          <div>产地: {product.farmName}</div>
                          <div>采收: {formatDateOnly(product.harvestDate)}</div>
                        </div>
                      </div>
                    </div>
                  )
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
