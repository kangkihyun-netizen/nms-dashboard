import { Site } from '../types'
import { CheckCircle, XCircle, AlertTriangle, WifiOff, ChevronRight } from 'lucide-react'

interface Props {
  sites: Site[]
  selectedSiteId: number | null
  onSelectSite: (id: number) => void
  compact?: boolean
}

const flagEmoji: Record<string, string> = {
  'South Korea': '🇰🇷', 'USA': '🇺🇸', 'UK': '🇬🇧', 'Germany': '🇩🇪',
  'Singapore': '🇸🇬', 'Japan': '🇯🇵', 'Australia': '🇦🇺', 'Brazil': '🇧🇷'
}

function HealthBadge({ health }: { health: Site['health'] }) {
  const cfg = {
    up: { color: '#00d084', icon: CheckCircle, label: 'OK' },
    warning: { color: '#ffa502', icon: AlertTriangle, label: 'WARN' },
    critical: { color: '#ff4757', icon: XCircle, label: 'CRIT' },
    vpn_down: { color: '#ff4757', icon: WifiOff, label: 'VPN DOWN' },
  }[health]

  return (
    <span className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
      style={{background: cfg.color + '20', color: cfg.color}}>
      <cfg.icon size={11} />
      {cfg.label}
    </span>
  )
}

export default function SiteTable({ sites, selectedSiteId, onSelectSite, compact }: Props) {
  const hq = sites.find(s => s.code === 'KR-HQ')
  const branches = sites.filter(s => s.code !== 'KR-HQ')

  return (
    <div className="rounded-xl overflow-hidden" style={{background:'#0f1629', border:'1px solid #1e2d4a'}}>
      <div className="px-4 py-3 flex items-center justify-between" style={{borderBottom:'1px solid #1e2d4a'}}>
        <h2 className="font-semibold text-sm text-white">Site Overview</h2>
        <span className="text-xs" style={{color:'#4a6080'}}>{sites.length} sites</span>
      </div>

      <div className="overflow-auto" style={{maxHeight: compact ? '70vh' : '400px'}}>
        {/* HQ First */}
        {hq && (
          <SiteRow site={hq} selected={selectedSiteId === hq.id} onSelect={onSelectSite} isHQ />
        )}
        {/* Divider */}
        <div className="px-4 py-1.5 text-xs font-semibold" style={{color:'#4a6080', background:'#0a0e1a', borderTop:'1px solid #1e2d4a', borderBottom:'1px solid #1e2d4a'}}>
          OVERSEAS BRANCHES (VPN)
        </div>
        {branches.map(site => (
          <SiteRow key={site.id} site={site} selected={selectedSiteId === site.id} onSelect={onSelectSite} />
        ))}
      </div>
    </div>
  )
}

function SiteRow({ site, selected, onSelect, isHQ }: { site: Site, selected: boolean, onSelect: (id: number) => void, isHQ?: boolean }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors"
      style={{
        background: selected ? '#1e2d4a' : 'transparent',
        borderBottom: '1px solid #1e2d4a',
        borderLeft: selected ? '3px solid #3b82f6' : '3px solid transparent',
      }}
      onClick={() => onSelect(site.id)}
    >
      <span className="text-2xl">{flagEmoji[site.country] ?? '🌐'}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm text-white truncate">{site.city}</span>
          {isHQ && <span className="text-xs px-1.5 py-0.5 rounded" style={{background:'#1e40af30', color:'#60a5fa'}}>HQ</span>}
        </div>
        <div className="text-xs mt-0.5" style={{color:'#4a6080'}}>
          {isHQ ? 'Korea HQ' : (
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full inline-block" style={{background: site.vpn_connected ? '#00d084' : '#ff4757'}}></span>
              VPN {site.vpn_connected ? `${site.vpn_latency_ms?.toFixed(0)}ms` : 'DOWN'}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1">
        <HealthBadge health={site.health} />
        <div className="text-xs" style={{color:'#4a6080'}}>
          <span style={{color:'#00d084'}}>{site.up_count}</span>
          {site.warning_count > 0 && <span style={{color:'#ffa502'}}> {site.warning_count}!</span>}
          {site.down_count > 0 && <span style={{color:'#ff4757'}}> {site.down_count}x</span>}
          /{site.device_count}
        </div>
      </div>
      <ChevronRight size={14} style={{color:'#4a6080'}} />
    </div>
  )
}
