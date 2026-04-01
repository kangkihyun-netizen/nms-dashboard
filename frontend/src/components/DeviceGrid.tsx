import { Device } from '../types'
import { Router, Server, MonitorCheck, Wifi, Shield, Terminal } from 'lucide-react'

interface Props {
  devices: Device[]
  onDeviceClick: (id: number) => void
}

const TYPE_ICONS: Record<string, any> = {
  router: Router, switch: MonitorCheck, server: Server,
  terminal: Terminal, firewall: Shield, ap: Wifi
}

function StatusDot({ status }: { status: Device['status'] }) {
  const colors = { up: '#00d084', down: '#ff4757', warning: '#ffa502', unknown: '#747d8c' }
  const cls = { up: '', down: 'pulse-red', warning: 'pulse-yellow', unknown: '' }
  return (
    <div className={`w-2.5 h-2.5 rounded-full ${cls[status]}`}
      style={{background: colors[status]}} />
  )
}

function DeviceCard({ device, onClick }: { device: Device, onClick: () => void }) {
  const Icon = TYPE_ICONS[device.device_type] ?? Server
  const borderColor = {up:'#00d08430', down:'#ff475750', warning:'#ffa50250', unknown:'#1e2d4a'}[device.status]
  const statusLabel = {up:'UP', down:'DOWN', warning:'WARN', unknown:'?'}[device.status]
  const statusColor = {up:'#00d084', down:'#ff4757', warning:'#ffa502', unknown:'#747d8c'}[device.status]

  return (
    <div
      className="rounded-lg p-3 cursor-pointer transition-all hover:scale-[1.02]"
      style={{background:'#0f1629', border:`1px solid ${borderColor}`}}
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{background:'#1e2d4a'}}>
            <Icon size={16} style={{color:'#60a5fa'}} />
          </div>
          <StatusDot status={device.status} />
        </div>
        <span className="text-xs font-bold px-2 py-0.5 rounded" style={{background: statusColor + '20', color: statusColor}}>
          {statusLabel}
        </span>
      </div>

      <div className="truncate font-medium text-sm text-white mb-0.5">{device.name.split('-').slice(1).join('-')}</div>
      <div className="text-xs mb-2" style={{color:'#4a6080'}}>{device.ip}</div>

      <div className="flex justify-between text-xs">
        <div>
          <span style={{color:'#4a6080'}}>RTT </span>
          <span style={{color: device.rtt_ms ? (device.rtt_ms > 300 ? '#ffa502' : '#c8d6f0') : '#747d8c'}}>
            {device.rtt_ms ? `${device.rtt_ms.toFixed(0)}ms` : '-'}
          </span>
        </div>
        <div>
          <span style={{color:'#4a6080'}}>Loss </span>
          <span style={{color: device.packet_loss_pct > 0 ? '#ffa502' : '#4a6080'}}>
            {device.packet_loss_pct.toFixed(0)}%
          </span>
        </div>
      </div>

      {device.consecutive_failures > 0 && (
        <div className="mt-2 text-xs px-2 py-1 rounded" style={{background:'#ff475715', color:'#ff4757'}}>
          {device.consecutive_failures} consecutive failures
        </div>
      )}
    </div>
  )
}

export default function DeviceGrid({ devices, onDeviceClick }: Props) {
  const byStatus = {
    down: devices.filter(d => d.status === 'down'),
    warning: devices.filter(d => d.status === 'warning'),
    unknown: devices.filter(d => d.status === 'unknown'),
    up: devices.filter(d => d.status === 'up'),
  }

  return (
    <div className="space-y-4">
      {byStatus.down.length > 0 && (
        <Section label={`DOWN (${byStatus.down.length})`} color="#ff4757" devices={byStatus.down} onDeviceClick={onDeviceClick} />
      )}
      {byStatus.warning.length > 0 && (
        <Section label={`DEGRADED (${byStatus.warning.length})`} color="#ffa502" devices={byStatus.warning} onDeviceClick={onDeviceClick} />
      )}
      {byStatus.unknown.length > 0 && (
        <Section label={`UNKNOWN (${byStatus.unknown.length})`} color="#747d8c" devices={byStatus.unknown} onDeviceClick={onDeviceClick} />
      )}
      {byStatus.up.length > 0 && (
        <Section label={`UP (${byStatus.up.length})`} color="#00d084" devices={byStatus.up} onDeviceClick={onDeviceClick} />
      )}
    </div>
  )
}

function Section({ label, color, devices, onDeviceClick }: { label: string, color: string, devices: Device[], onDeviceClick: (id: number) => void }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <div className="h-px flex-1" style={{background: color + '40'}}></div>
        <span className="text-xs font-bold" style={{color}}>{label}</span>
        <div className="h-px flex-1" style={{background: color + '40'}}></div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
        {devices.map((d: Device) => (
          <DeviceCard key={d.id} device={d} onClick={() => onDeviceClick(d.id)} />
        ))}
      </div>
    </div>
  )
}
