export interface Site {
  id: number
  code: string
  name: string
  country: string
  city: string
  timezone: string
  vpn_connected: boolean
  vpn_latency_ms: number | null
  lat: number
  lon: number
  health: 'up' | 'warning' | 'critical' | 'vpn_down'
  device_count: number
  up_count: number
  down_count: number
  warning_count: number
}

export interface Device {
  id: number
  site_id: number
  site_code: string
  site_name: string
  name: string
  hostname: string
  ip: string
  device_type: 'router' | 'switch' | 'server' | 'terminal' | 'firewall' | 'ap'
  status: 'up' | 'down' | 'warning' | 'unknown'
  last_seen: string | null
  last_check: string | null
  rtt_ms: number | null
  packet_loss_pct: number
  consecutive_failures: number
  description: string | null
}

export interface DeviceDetail extends Device {
  vpn_connected: boolean
  ping_history: PingRecord[]
  active_alerts: AlertDetail[]
  site_context: {
    total_devices: number
    down_devices: number
    up_devices: number
  }
}

export interface PingRecord {
  timestamp: string
  success: boolean
  rtt_ms: number | null
}

export interface Alert {
  id: number
  device_name: string
  device_ip: string
  site_name: string
  site_code: string
  fault_type: 'network' | 'vpn' | 'hang' | 'hardware' | 'unknown'
  severity: 'info' | 'warning' | 'critical'
  title: string
  message: string
  rca_suggestion: string | null
  timestamp: string
  resolved: boolean
  resolved_at: string | null
}

export interface AlertDetail {
  id: number
  fault_type: string
  severity: string
  title: string
  message: string
  rca_suggestion: string | null
  timestamp: string
}

export interface Stats {
  total_devices: number
  up: number
  down: number
  warning: number
  unknown: number
  active_alerts: number
  critical_alerts: number
  total_sites: number
  vpn_down_sites: number
  health_pct: number
}
