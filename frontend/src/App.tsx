import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { Site, Device, Alert, Stats } from './types'
import { useWebSocket } from './hooks/useWebSocket'
import Header from './components/Header'
import StatsBar from './components/StatsBar'
import SiteTable from './components/SiteTable'
import DeviceGrid from './components/DeviceGrid'
import AlertFeed from './components/AlertFeed'
import DeviceModal from './components/DeviceModal'

type View = 'overview' | 'devices' | 'alerts'

export default function App() {
  const [view, setView] = useState<View>('overview')
  const [sites, setSites] = useState<Site[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [selectedSiteId, setSelectedSiteId] = useState<number | null>(null)
  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null)
  const [lastUpdate, setLastUpdate] = useState(new Date())

  const fetchAll = useCallback(async () => {
    try {
      const [sitesRes, devicesRes, alertsRes, statsRes] = await Promise.all([
        axios.get('/api/sites'),
        axios.get('/api/devices'),
        axios.get('/api/alerts?resolved=false&limit=20'),
        axios.get('/api/stats'),
      ])
      setSites(sitesRes.data)
      setDevices(devicesRes.data)
      setAlerts(alertsRes.data)
      setStats(statsRes.data)
      setLastUpdate(new Date())
    } catch (e) {
      console.error('Fetch error', e)
    }
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])

  // Poll every 30s as fallback
  useEffect(() => {
    const interval = setInterval(fetchAll, 30000)
    return () => clearInterval(interval)
  }, [fetchAll])

  const handleWsMessage = useCallback((data: any) => {
    if (data.type === 'device_update') {
      setDevices(prev => prev.map(d =>
        d.id === data.device.id ? { ...d, ...data.device } : d
      ))
      setLastUpdate(new Date())
      // Re-fetch stats and alerts on device update
      axios.get('/api/stats').then(r => setStats(r.data))
      axios.get('/api/alerts?resolved=false&limit=20').then(r => setAlerts(r.data))
    }
  }, [])

  useWebSocket(handleWsMessage)

  const filteredDevices = selectedSiteId
    ? devices.filter(d => d.site_id === selectedSiteId)
    : devices

  return (
    <div className="min-h-screen" style={{background:'#0a0e1a'}}>
      <Header
        view={view}
        setView={setView}
        lastUpdate={lastUpdate}
        criticalCount={stats?.critical_alerts ?? 0}
      />

      {stats && <StatsBar stats={stats} />}

      <div className="p-4">
        {view === 'overview' && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2">
              <SiteTable
                sites={sites}
                selectedSiteId={selectedSiteId}
                onSelectSite={(id) => {
                  setSelectedSiteId(id === selectedSiteId ? null : id)
                  setView('devices')
                }}
              />
            </div>
            <div>
              <AlertFeed
                alerts={alerts}
                onDeviceClick={(deviceId) => setSelectedDeviceId(deviceId)}
                onRefresh={fetchAll}
              />
            </div>
          </div>
        )}

        {view === 'devices' && (
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
            <div className="xl:col-span-1">
              <SiteTable
                sites={sites}
                selectedSiteId={selectedSiteId}
                onSelectSite={(id) => setSelectedSiteId(id === selectedSiteId ? null : id)}
                compact
              />
            </div>
            <div className="xl:col-span-3">
              <DeviceGrid
                devices={filteredDevices}
                onDeviceClick={(id) => setSelectedDeviceId(id)}
              />
            </div>
          </div>
        )}

        {view === 'alerts' && (
          <AlertFeed
            alerts={alerts}
            onDeviceClick={(deviceId) => {
              setSelectedDeviceId(deviceId)
              setView('devices')
            }}
            onRefresh={fetchAll}
            fullPage
          />
        )}
      </div>

      {selectedDeviceId && (
        <DeviceModal
          deviceId={selectedDeviceId}
          onClose={() => setSelectedDeviceId(null)}
          onRefresh={fetchAll}
        />
      )}
    </div>
  )
}
