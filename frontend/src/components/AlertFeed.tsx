import { Alert } from '../types'
import { AlertTriangle, Wifi, WifiOff, Cpu, HelpCircle, Check, RefreshCw } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import axios from 'axios'

interface Props {
  alerts: Alert[]
  onDeviceClick: (id: number) => void
  onRefresh: () => void
  fullPage?: boolean
}

const FAULT_CONFIG: Record<string, any> = {
  hang: { color: '#ff4757', icon: Cpu, label: 'Device Hang' },
  hardware: { color: '#ff4757', icon: AlertTriangle, label: 'Hardware Fault' },
  vpn: { color: '#ffa502', icon: WifiOff, label: 'VPN Down' },
  network: { color: '#ffa502', icon: Wifi, label: 'Network Issue' },
  unknown: { color: '#747d8c', icon: HelpCircle, label: 'Unknown' },
}

export default function AlertFeed({ alerts, onDeviceClick, onRefresh, fullPage }: Props) {
  const handleResolve = async (alertId: number, e: React.MouseEvent) => {
    e.stopPropagation()
    await axios.post(`/api/alerts/${alertId}/resolve`)
    onRefresh()
  }

  return (
    <div className="rounded-xl overflow-hidden h-full" style={{background:'#0f1629', border:'1px solid #1e2d4a'}}>
      <div className="px-4 py-3 flex items-center justify-between" style={{borderBottom:'1px solid #1e2d4a'}}>
        <h2 className="font-semibold text-sm text-white">
          Active Alerts
          {alerts.length > 0 && (
            <span className="ml-2 text-xs px-2 py-0.5 rounded-full" style={{background:'#ff475730', color:'#ff4757'}}>
              {alerts.length}
            </span>
          )}
        </h2>
        <button onClick={onRefresh} className="p-1.5 rounded transition-colors" style={{color:'#4a6080'}}>
          <RefreshCw size={13} />
        </button>
      </div>

      <div className="overflow-auto" style={{maxHeight: fullPage ? '80vh' : '400px'}}>
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2" style={{color:'#4a6080'}}>
            <Check size={32} style={{color:'#00d084'}} />
            <p className="text-sm">No active alerts</p>
          </div>
        ) : (
          alerts.map(alert => {
            const cfg = FAULT_CONFIG[alert.fault_type] ?? FAULT_CONFIG.unknown
            return (
              <div
                key={alert.id}
                className="px-4 py-3 cursor-pointer transition-colors"
                style={{borderBottom:'1px solid #1e2d4a', borderLeft: `3px solid ${cfg.color}`}}
                onClick={() => onDeviceClick(alert.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <cfg.icon size={14} style={{color: cfg.color, marginTop: 2, flexShrink: 0}} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold px-1.5 py-0.5 rounded" style={{background: cfg.color + '20', color: cfg.color}}>
                          {cfg.label}
                        </span>
                        <span className="text-xs font-bold text-white truncate">{alert.device_name}</span>
                      </div>
                      <p className="text-xs mt-1" style={{color:'#c8d6f0'}}>{alert.title.replace(/\[.*?\]\s?/, '')}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs" style={{color:'#4a6080'}}>{alert.site_name}</span>
                        <span className="text-xs" style={{color:'#4a6080'}}>•</span>
                        <span className="text-xs" style={{color:'#4a6080'}}>
                          {formatDistanceToNow(new Date(alert.timestamp), {addSuffix: true})}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={(e) => handleResolve(alert.id, e)}
                    className="text-xs px-2 py-1 rounded shrink-0 transition-colors"
                    style={{background:'#1e2d4a', color:'#4a6080'}}
                  >
                    Resolve
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
