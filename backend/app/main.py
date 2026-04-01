from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import List, Optional
import asyncio

from .database import engine, get_db, SessionLocal
from . import models
from .models import Site, Device, PingRecord, Alert
from .seed import seed_database
from .monitor import manager, monitoring_loop

models.Base.metadata.create_all(bind=engine)

@asynccontextmanager
async def lifespan(app: FastAPI):
    seed_database()
    task = asyncio.create_task(monitoring_loop())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass

app = FastAPI(title="NMS Dashboard API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

@app.get("/api/sites")
def get_sites(db: Session = Depends(get_db)):
    sites = db.query(Site).all()
    result = []
    for site in sites:
        devices = db.query(Device).filter(Device.site_id == site.id).all()
        up = sum(1 for d in devices if d.status == "up")
        down = sum(1 for d in devices if d.status == "down")
        warning = sum(1 for d in devices if d.status == "warning")

        site_health = "up"
        if not site.vpn_connected and site.code != "KR-HQ":
            site_health = "vpn_down"
        elif down > 0:
            site_health = "critical" if down >= 2 else "warning"
        elif warning > 0:
            site_health = "warning"

        result.append({
            "id": site.id,
            "code": site.code,
            "name": site.name,
            "country": site.country,
            "city": site.city,
            "timezone": site.timezone,
            "vpn_connected": site.vpn_connected,
            "vpn_latency_ms": site.vpn_latency_ms,
            "lat": site.lat,
            "lon": site.lon,
            "health": site_health,
            "device_count": len(devices),
            "up_count": up,
            "down_count": down,
            "warning_count": warning,
        })
    return result

@app.get("/api/devices")
def get_devices(site_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(Device)
    if site_id:
        query = query.filter(Device.site_id == site_id)
    devices = query.all()

    result = []
    for d in devices:
        site = db.query(Site).filter(Site.id == d.site_id).first()
        result.append({
            "id": d.id,
            "site_id": d.site_id,
            "site_code": site.code if site else "",
            "site_name": site.name if site else "",
            "name": d.name,
            "hostname": d.hostname,
            "ip": d.ip,
            "device_type": d.device_type,
            "status": d.status,
            "last_seen": d.last_seen.isoformat() if d.last_seen else None,
            "last_check": d.last_check.isoformat() if d.last_check else None,
            "rtt_ms": d.rtt_ms,
            "packet_loss_pct": d.packet_loss_pct,
            "consecutive_failures": d.consecutive_failures,
            "description": d.description,
        })
    return result

@app.get("/api/devices/{device_id}")
def get_device(device_id: int, db: Session = Depends(get_db)):
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    site = db.query(Site).filter(Site.id == device.site_id).first()

    # Get ping history (last 60 records)
    pings = db.query(PingRecord).filter(
        PingRecord.device_id == device_id
    ).order_by(PingRecord.timestamp.desc()).limit(60).all()

    # Get active alerts
    alerts = db.query(Alert).filter(
        Alert.device_id == device_id,
        Alert.resolved == False
    ).order_by(Alert.timestamp.desc()).all()

    # Get other site devices for context
    site_devices = db.query(Device).filter(
        Device.site_id == device.site_id,
        Device.id != device_id
    ).all()

    return {
        "id": device.id,
        "site_id": device.site_id,
        "site_code": site.code if site else "",
        "site_name": site.name if site else "",
        "vpn_connected": site.vpn_connected if site else False,
        "name": device.name,
        "hostname": device.hostname,
        "ip": device.ip,
        "device_type": device.device_type,
        "status": device.status,
        "last_seen": device.last_seen.isoformat() if device.last_seen else None,
        "last_check": device.last_check.isoformat() if device.last_check else None,
        "rtt_ms": device.rtt_ms,
        "packet_loss_pct": device.packet_loss_pct,
        "consecutive_failures": device.consecutive_failures,
        "description": device.description,
        "ping_history": [
            {
                "timestamp": p.timestamp.isoformat(),
                "success": p.success,
                "rtt_ms": p.rtt_ms
            } for p in reversed(pings)
        ],
        "active_alerts": [
            {
                "id": a.id,
                "fault_type": a.fault_type,
                "severity": a.severity,
                "title": a.title,
                "message": a.message,
                "rca_suggestion": a.rca_suggestion,
                "timestamp": a.timestamp.isoformat(),
            } for a in alerts
        ],
        "site_context": {
            "total_devices": len(site_devices) + 1,
            "down_devices": sum(1 for d in site_devices if d.status == "down"),
            "up_devices": sum(1 for d in site_devices if d.status == "up"),
        }
    }

@app.get("/api/alerts")
def get_alerts(resolved: Optional[bool] = None, limit: int = 50, db: Session = Depends(get_db)):
    query = db.query(Alert)
    if resolved is not None:
        query = query.filter(Alert.resolved == resolved)
    alerts = query.order_by(Alert.timestamp.desc()).limit(limit).all()

    result = []
    for a in alerts:
        device = db.query(Device).filter(Device.id == a.device_id).first() if a.device_id else None
        site = db.query(Site).filter(Site.id == a.site_id).first()
        result.append({
            "id": a.id,
            "device_name": device.name if device else "Unknown",
            "device_ip": device.ip if device else "-",
            "site_name": site.name if site else "Unknown",
            "site_code": site.code if site else "",
            "fault_type": a.fault_type,
            "severity": a.severity,
            "title": a.title,
            "message": a.message,
            "rca_suggestion": a.rca_suggestion,
            "timestamp": a.timestamp.isoformat(),
            "resolved": a.resolved,
            "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None,
        })
    return result

@app.post("/api/alerts/{alert_id}/resolve")
def resolve_alert(alert_id: int, db: Session = Depends(get_db)):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.resolved = True
    alert.resolved_at = datetime.utcnow()
    db.commit()
    return {"status": "resolved"}

@app.post("/api/devices/{device_id}/reboot")
def reboot_device(device_id: int, db: Session = Depends(get_db)):
    """Simulate remote reboot command"""
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    # Simulate reboot - device goes down briefly then comes back up
    device.status = "unknown"
    device.consecutive_failures = 0
    device.rtt_ms = None
    db.commit()

    return {"status": "reboot_command_sent", "device": device.name, "message": "Reboot command sent. Device will be back online in ~2 minutes."}

@app.get("/api/stats")
def get_stats(db: Session = Depends(get_db)):
    total_devices = db.query(Device).count()
    up = db.query(Device).filter(Device.status == "up").count()
    down = db.query(Device).filter(Device.status == "down").count()
    warning = db.query(Device).filter(Device.status == "warning").count()
    unknown = db.query(Device).filter(Device.status == "unknown").count()

    active_alerts = db.query(Alert).filter(Alert.resolved == False).count()
    critical_alerts = db.query(Alert).filter(Alert.resolved == False, Alert.severity == "critical").count()

    total_sites = db.query(Site).count()
    vpn_down_sites = db.query(Site).filter(Site.vpn_connected == False, Site.code != "KR-HQ").count()

    return {
        "total_devices": total_devices,
        "up": up,
        "down": down,
        "warning": warning,
        "unknown": unknown,
        "active_alerts": active_alerts,
        "critical_alerts": critical_alerts,
        "total_sites": total_sites,
        "vpn_down_sites": vpn_down_sites,
        "health_pct": round(up / total_devices * 100, 1) if total_devices > 0 else 0,
    }
