import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { useEffect, useState } from 'react'
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Products from "@/pages/Products";
import ProcessRecords from "@/pages/ProcessRecords";
import Inspection from "@/pages/Inspection";
import Trace from "@/pages/Trace";
import Alerts from "@/pages/Alerts";
import TraceCodes from "@/pages/TraceCodes";
import Temperature from "@/pages/Temperature";
import Recall from "@/pages/Recall";
import { api } from "@/api";
import type { Alert } from "@/types";

export default function App() {
  const [unreadAlerts, setUnreadAlerts] = useState(0)

  const loadUnread = async () => {
    const res = await api.get<Alert[]>('/alerts')
    if (res.success && res.data) {
      setUnreadAlerts(res.data.filter(a => !a.isRead).length)
    }
  }

  useEffect(() => {
    loadUnread()
    const timer = setInterval(loadUnread, 30000)
    return () => clearInterval(timer)
  }, [])

  return (
    <Router>
      <Layout unreadAlerts={unreadAlerts}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/process" element={<ProcessRecords />} />
          <Route path="/inspection" element={<Inspection />} />
          <Route path="/trace" element={<Trace />} />
          <Route path="/tracecodes" element={<TraceCodes />} />
          <Route path="/temperature" element={<Temperature />} />
          <Route path="/recall" element={<Recall />} />
          <Route path="/alerts" element={<Alerts onRefresh={loadUnread} />} />
        </Routes>
      </Layout>
    </Router>
  );
}
