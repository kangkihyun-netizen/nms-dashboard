import { Stats } from '../types'
import { CheckCircle, XCircle, AlertTriangle, Bell, Globe } from 'lucide-react'

interface Props { stats: Stats }

export default function StatsBar({ stats }: Props) {
  const cards = [
    { label: 'Health Score', value: `${stats.health_pct}%`, sub: `${stats.up}/${stats.total_devices} devices up`, color: stats.health_pct >= 90 ? '#00d084' : stats.health_pct >= 70 ? '#ffa502' : '#ff4757', icon: CheckCircle },
    { label: 'Devices UP', value: stats.up, sub: 'responding normally', color: '#00d084', icon: CheckCircle },
    { label: 'Devices DOWN', value: stats.down, sub: 'not responding', color: '#ff4757', icon: XCircle },
    { label: 'Degraded', value: stats.warning, sub: 'packet loss / high latency', color: '#ffa502', icon: AlertTriangle },
    { label: 'Active Alerts', value: stats.active_alerts, sub: `${stats.critical_alerts} critical`, color: stats.critical_alerts > 0 ? '#ff4757' : '#ffa502', icon: Bell },
    { label: 'Sites', value: `${stats.total_sites - stats.vpn_down_sites}/${stats.total_sites}`, sub: stats.vpn_down_sites > 0 ? `${stats.vpn_down_sites} VPN down` : 'All VPN connected', color: stats.vpn_down_sites > 0 ? '#ff4757' : '#00d084', icon: Globe },
  ]

  return (
    <div className="px-4 py-3 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {cards.map(card => (
        <div key={card.label} className="rounded-lg p-3" style={{background:'#0f1629', border:'1px solid #1e2d4a'}}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs" style={{color:'#4a6080'}}>{card.label}</span>
            <card.icon size={14} style={{color: card.color}} />
          </div>
          <div className="text-xl font-bold" style={{color: card.color}}>{card.value}</div>
          <div className="text-xs mt-0.5" style={{color:'#4a6080'}}>{card.sub}</div>
        </div>
      ))}
    </div>
  )
}
