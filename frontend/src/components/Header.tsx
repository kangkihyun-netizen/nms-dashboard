import { Activity, Monitor, Bell, Wifi, RefreshCw } from 'lucide-react'
import { format } from 'date-fns'

type View = 'overview' | 'devices' | 'alerts'

interface Props {
  view: View
  setView: (v: View) => void
  lastUpdate: Date
  criticalCount: number
}

export default function Header({ view, setView, lastUpdate, criticalCount }: Props) {
  return (
    <header style={{background:'#0f1629', borderBottom:'1px solid #1e2d4a'}} className="sticky top-0 z-50">
      <div className="px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{background:'linear-gradient(135deg,#3b82f6,#06b6d4)'}}>
              <Activity size={18} className="text-white" />
            </div>
            <div>
              <h1 className="font-bold text-white text-sm leading-none">NMS Dashboard</h1>
              <p className="text-xs" style={{color:'#4a6080'}}>Network Operations Center</p>
            </div>
          </div>

          <div className="flex items-center gap-1 ml-4" style={{borderLeft:'1px solid #1e2d4a', paddingLeft:'16px'}}>
            {(['overview', 'devices', 'alerts'] as View[]).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="px-3 py-1.5 rounded text-xs font-medium transition-colors capitalize relative"
                style={{
                  background: view === v ? '#1e2d4a' : 'transparent',
                  color: view === v ? '#60a5fa' : '#4a6080',
                }}
              >
                {v === 'alerts' && criticalCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-xs flex items-center justify-center font-bold"
                    style={{background:'#ff4757', color:'white', fontSize:'10px'}}>
                    {criticalCount}
                  </span>
                )}
                {v === 'overview' && <Monitor size={12} className="inline mr-1" />}
                {v === 'devices' && <Wifi size={12} className="inline mr-1" />}
                {v === 'alerts' && <Bell size={12} className="inline mr-1" />}
                {v}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs" style={{color:'#4a6080'}}>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full" style={{background:'#00d084', boxShadow:'0 0 6px #00d084'}}></div>
            <span>LIVE</span>
          </div>
          <div className="flex items-center gap-1">
            <RefreshCw size={11} />
            <span>{format(lastUpdate, 'HH:mm:ss')}</span>
          </div>
        </div>
      </div>
    </header>
  )
}
