import { useState, useEffect } from 'react'
import axios from 'axios'
import { DeviceDetail } from '../types'
import { X, RefreshCw, RotateCcw, Router, Server, MonitorCheck, Wifi, Shield, Terminal, CheckCircle, WifiOff, AlertTriangle, HelpCircle } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { format } from 'date-fns'

interface Props {
  deviceId: number
  onClose: () => void
  onRefresh: () => void
}

const TYPE_ICONS: Record<string, any> = {
  router: Router, switch: MonitorCheck, server: Server,
  terminal: Terminal, firewall: Shield, ap: Wifi
}

const FAULT_ICONS: Record<string, any> = {
  hang: { icon: Terminal, color: '#ff4757', bg: '#ff475715' },
  hardware: { icon: AlertTriangle, color: '#ff4757', bg: '#ff475715' },
  vpn: { icon: WifiOff, color: '#ffa502', bg: '#ffa50215' },
  network: { icon: Wifi, color: '#ffa502', bg: '#ffa50215' },
  unknown: { icon: HelpCircle, color: '#747d8c', bg: '#74747d15' },
}

export default function DeviceModal({ deviceId, onClose, onRefresh }: Props) {
  const [device, setDevice] = useState<DeviceDetail | null>(null)
  const [rebooting, setRebooting] = useState(false)
  const [rebootMsg, setRebootMsg] = useState('')

  const fetchDevice = async () => {
    const res = await axios.get(`/api/devices/${deviceId}`)
    setDevice(res.data)
  }

  useEffect(() => { fetchDevice() }, [deviceId])

  const handleReboot = async () => {
    if (!device) return
    setRebooting(true)
    const res = await axios.post(`/api/devices/${deviceId}/reboot`)
    setRebootMsg(res.data.message)
    setTimeout(() => { fetchDevice(); onRefresh(); setRebooting(false) }, 2000)
  }

  if (!device) return null

  const Icon = TYPE_ICONS[device.device_type] ?? Server
  const statusColor = {up:'#00d084', down:'#ff4757', warning:'#ffa502', unknown:'#747d8c'}[device.status]

  const chartData = device.ping_history.slice(-40).map((p, i) => ({
    i,
    time: format(new Date(p.timestamp), 'HH:mm'),
    rtt: p.success ? p.rtt_ms : null,
    failed: !p.success ? 0 : null,
  }))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:'#000000a0', backdropFilter:'blur(4px)'}}>
      <div className="w-full max-w-3xl max-h-[90vh] overflow-auto rounded-2xl"
        style={{background:'#0f1629', border:'1px solid #1e2d4a', boxShadow:'0 0 60px #000'}}>

        {/* Header */}
        <div className="flex items-center justify-between p-4" style={{borderBottom:'1px solid #1e2d4a'}}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{background:'#1e2d4a'}}>
              <Icon size={20} style={{color:'#60a5fa'}} />
            </div>
            <div>
              <h2 className="font-bold text-white">{device.name}</h2>
              <p className="text-xs" style={{color:'#4a6080'}}>{device.ip} · {device.device_type} · {device.site_name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold px-3 py-1 rounded-full" style={{background: statusColor + '20', color: statusColor}}>
              {device.status.toUpperCase()}
            </span>
            <button onClick={fetchDevice} className="p-2 rounded-lg transition-colors" style={{background:'#1e2d4a', color:'#4a6080'}}>
              <RefreshCw size={14} />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg transition-colors" style={{background:'#1e2d4a', color:'#4a6080'}}>
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Stats row */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'RTT', value: device.rtt_ms ? `${device.rtt_ms.toFixed(1)}ms` : '-', color: device.rtt_ms ? (device.rtt_ms > 300 ? '#ffa502' : '#00d084') : '#747d8c' },
              { label: 'Packet Loss', value: `${device.packet_loss_pct.toFixed(0)}%`, color: device.packet_loss_pct > 0 ? '#ffa502' : '#00d084' },
              { label: 'Failures', value: device.consecutive_failures.toString(), color: device.consecutive_failures > 0 ? '#ff4757' : '#00d084' },
              { label: 'VPN', value: device.vpn_connected ? 'Connected' : 'DOWN', color: device.vpn_connected ? '#00d084' : '#ff4757' },
            ].map(stat => (
              <div key={stat.label} className="rounded-lg p-3 text-center" style={{background:'#0a0e1a', border:'1px solid #1e2d4a'}}>
                <div className="text-xs mb-1" style={{color:'#4a6080'}}>{stat.label}</div>
                <div className="font-bold text-sm" style={{color: stat.color}}>{stat.value}</div>
              </div>
            ))}
          </div>

          {/* RTT Chart */}
          <div className="rounded-xl p-3" style={{background:'#0a0e1a', border:'1px solid #1e2d4a'}}>
            <div className="text-xs font-semibold mb-3" style={{color:'#4a6080'}}>PING HISTORY (RTT ms)</div>
            <ResponsiveContainer width="100%" height={140}>
              <LineChart data={chartData} margin={{top:5, right:5, left:0, bottom:0}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                <XAxis dataKey="time" tick={{fontSize:10, fill:'#4a6080'}} interval={9} />
                <YAxis tick={{fontSize:10, fill:'#4a6080'}} width={35} />
                <Tooltip
                  contentStyle={{background:'#0f1629', border:'1px solid #1e2d4a', borderRadius:8, fontSize:12}}
                  labelStyle={{color:'#c8d6f0'}}
                />
                <Line type="monotone" dataKey="rtt" stroke="#3b82f6" strokeWidth={2} dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="failed" stroke="#ff4757" strokeWidth={0} dot={{fill:'#ff4757', r:4}} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Active Alerts / RCA */}
          {device.active_alerts.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-semibold" style={{color:'#4a6080'}}>ROOT CAUSE ANALYSIS</div>
              {device.active_alerts.map(alert => {
                const cfg = FAULT_ICONS[alert.fault_type] ?? FAULT_ICONS.unknown
                const FaultIcon = cfg.icon
                return (
                  <div key={alert.id} className="rounded-xl p-4" style={{background: cfg.bg, border: `1px solid ${cfg.color}30`}}>
                    <div className="flex items-center gap-2 mb-3">
                      <FaultIcon size={16} style={{color: cfg.color}} />
                      <span className="font-bold text-sm" style={{color: cfg.color}}>{alert.title}</span>
                    </div>
                    <p className="text-xs mb-3" style={{color:'#c8d6f0'}}>{alert.message}</p>
                    {alert.rca_suggestion && (
                      <div className="rounded-lg p-3" style={{background:'#0a0e1a'}}>
                        <div className="text-xs font-semibold mb-2" style={{color:'#60a5fa'}}>RCA Steps</div>
                        {alert.rca_suggestion.split('\n').map((line, i) => (
                          <div key={i} className="text-xs py-0.5" style={{
                            color: line.startsWith('★') ? '#ffa502' : '#c8d6f0',
                            fontWeight: line.startsWith('★') ? 'bold' : 'normal'
                          }}>
                            {line}
                          </div>
                        ))}
                      </div>
                    )}

                    {alert.fault_type === 'hang' && (
                      <button
                        onClick={handleReboot}
                        disabled={rebooting}
                        className="mt-3 flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-colors"
                        style={{background:'#ff4757', color:'white', opacity: rebooting ? 0.6 : 1}}
                      >
                        <RotateCcw size={14} />
                        {rebooting ? 'Sending reboot...' : 'Send Remote Reboot'}
                      </button>
                    )}
                    {rebootMsg && (
                      <p className="mt-2 text-xs" style={{color:'#ffa502'}}>{rebootMsg}</p>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {device.status === 'up' && device.active_alerts.length === 0 && (
            <div className="rounded-xl p-4 flex items-center gap-3" style={{background:'#00d08415', border:'1px solid #00d08430'}}>
              <CheckCircle size={20} style={{color:'#00d084'}} />
              <div>
                <div className="font-semibold text-sm" style={{color:'#00d084'}}>Device Operating Normally</div>
                <div className="text-xs" style={{color:'#4a6080'}}>No issues detected</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
