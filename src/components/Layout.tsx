import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Sprout,
  GitBranch,
  ClipboardCheck,
  Search,
  AlertTriangle,
  BarChart3,
  Leaf,
  Menu,
  X,
  Bell,
  QrCode,
  Thermometer,
  AlertOctagon,
} from 'lucide-react'

interface NavItem {
  path: string
  label: string
  icon: React.ReactNode
}

const navItems: NavItem[] = [
  { path: '/', label: '统计面板', icon: <LayoutDashboard size={20} /> },
  { path: '/products', label: '产品登记', icon: <Sprout size={20} /> },
  { path: '/process', label: '流转记录', icon: <GitBranch size={20} /> },
  { path: '/inspection', label: '质检管理', icon: <ClipboardCheck size={20} /> },
  { path: '/trace', label: '溯源查询', icon: <Search size={20} /> },
  { path: '/tracecodes', label: '溯源码管理', icon: <QrCode size={20} /> },
  { path: '/temperature', label: '温度监控', icon: <Thermometer size={20} /> },
  { path: '/recall', label: '召回管理', icon: <AlertOctagon size={20} /> },
  { path: '/alerts', label: '预警系统', icon: <AlertTriangle size={20} /> },
]

interface LayoutProps {
  children: React.ReactNode
  unreadAlerts: number
}

export default function Layout({ children, unreadAlerts }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const location = useLocation()

  const currentItem = navItems.find(item =>
    item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
  )

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside
        className={`${
          sidebarOpen ? 'w-64' : 'w-20'
        } bg-gradient-to-b from-emerald-800 to-emerald-900 text-white transition-all duration-300 flex flex-col shrink-0`}
      >
        <div className="h-16 flex items-center px-4 border-b border-emerald-700">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shrink-0">
            <Leaf size={24} />
          </div>
          {sidebarOpen && (
            <div className="ml-3 overflow-hidden">
              <div className="font-bold text-lg whitespace-nowrap">溯源系统</div>
              <div className="text-xs text-emerald-200 whitespace-nowrap">田间到餐桌</div>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(item => {
            const isActive =
              item.path === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.path)
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex items-center px-3 py-3 rounded-lg transition-colors group ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-lg'
                    : 'text-emerald-100 hover:bg-emerald-700/50'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                {sidebarOpen && <span className="ml-3 whitespace-nowrap">{item.label}</span>}
                {sidebarOpen && item.path === '/alerts' && unreadAlerts > 0 && (
                  <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                    {unreadAlerts > 99 ? '99+' : unreadAlerts}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="p-3 border-t border-emerald-700">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-full flex items-center justify-center px-3 py-2 rounded-lg hover:bg-emerald-700/50 transition-colors"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0">
          <div>
            <h1 className="text-xl font-semibold text-slate-800">
              {currentItem?.label || '农产品溯源系统'}
            </h1>
            <p className="text-xs text-slate-500">
              前端端口: 3437 · 后端端口: 8437
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <NavLink
              to="/alerts"
              className="relative p-2 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <Bell size={20} className="text-slate-600" />
              {unreadAlerts > 0 && (
                <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {unreadAlerts > 9 ? '9+' : unreadAlerts}
                </span>
              )}
            </NavLink>
            <div className="flex items-center space-x-2">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white font-semibold">
                管
              </div>
              <div className="hidden md:block">
                <div className="text-sm font-medium text-slate-800">管理员</div>
                <div className="text-xs text-slate-500">系统管理员</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </div>
  )
}
