"""Background monitoring service with simulated ping for demo"""
import asyncio
import random
import json
from datetime import datetime, timedelta
from typing import Set, Any
from sqlalchemy.orm import Session
from .database import SessionLocal
from .models import Device, PingRecord, Alert, Site
from .rca import classify_fault

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[Any] = set()

    async def connect(self, websocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket):
        self.active_connections.discard(websocket)

    async def broadcast(self, data: dict):
        dead = set()
        msg = json.dumps(data)
        for ws in self.active_connections:
            try:
                await ws.send_text(msg)
            except:
                dead.add(ws)
        self.active_connections -= dead

manager = ConnectionManager()


async def ping_device_simulated(device: Device) -> tuple[bool, float | None]:
    """Simulate ping with realistic behavior based on device status"""
    await asyncio.sleep(0.01)  # simulate network latency

    base_rtt = {
        "KR-HQ": 5, "JP-TK": 35, "SG-SG": 65, "AU-SY": 85,
        "UK-LN": 120, "DE-FR": 125, "US-NY": 145, "US-LA": 160, "BR-SP": 200
    }

    site_code = device.name.split("-")[0] + "-" + device.name.split("-")[1] if "-" in device.name else "KR-HQ"
    base = base_rtt.get(site_code, 100)

    if device.status == "down":
        # Stay down with high probability, occasionally flap
        if random.random() > 0.95:  # 5% chance to recover
            return True, base + random.gauss(0, 5)
        return False, None
    elif device.status == "warning":
        # Higher packet loss
        if random.random() < 0.3:
            return False, None
        return True, base + random.gauss(0, base * 0.3)
    else:
        # Normal operation
        if random.random() < 0.01:  # 1% random failure
            return False, None
        return True, max(1.0, base + random.gauss(0, base * 0.1))


async def check_device(device_id: int, db: Session):  # noqa: caller must close db
    try:
        await _check_device_inner(device_id, db)
    finally:
        db.close()


async def _check_device_inner(device_id: int, db: Session):
    """Check a single device and update its status"""
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        return

    site = db.query(Site).filter(Site.id == device.site_id).first()

    # If VPN is down, device is unreachable
    if not site.vpn_connected:
        success, rtt = False, None
    else:
        success, rtt = await ping_device_simulated(device)

    now = datetime.utcnow()

    # Save ping record
    db.add(PingRecord(device_id=device.id, timestamp=now, success=success, rtt_ms=rtt))

    # Update device
    old_status = device.status
    device.last_check = now

    if success:
        device.rtt_ms = rtt
        device.consecutive_failures = 0
        device.last_seen = now

        # Determine status based on packet loss and latency
        recent_pings = db.query(PingRecord).filter(
            PingRecord.device_id == device.id,
            PingRecord.timestamp > now - timedelta(minutes=5)
        ).all()

        if recent_pings:
            loss = sum(1 for p in recent_pings if not p.success) / len(recent_pings) * 100
            device.packet_loss_pct = loss

            if loss > 30:
                device.status = "warning"
            elif rtt and rtt > 500:
                device.status = "warning"
            else:
                device.status = "up"
    else:
        device.consecutive_failures += 1
        device.packet_loss_pct = 100.0

        if device.consecutive_failures >= 3:
            device.status = "down"
        elif device.consecutive_failures >= 1:
            device.status = "warning"

    # Check if status changed
    if old_status != device.status and device.status in ("down", "warning"):
        # Get context for RCA
        site_devices = db.query(Device).filter(
            Device.site_id == device.site_id,
            Device.id != device.id
        ).all()
        other_down = sum(1 for d in site_devices if d.status == "down") >= 2

        # Get average RTT from last hour
        hour_ago = now - timedelta(hours=1)
        prev_pings = db.query(PingRecord).filter(
            PingRecord.device_id == device.id,
            PingRecord.timestamp > hour_ago,
            PingRecord.success == True
        ).all()
        prev_avg = sum(p.rtt_ms for p in prev_pings) / len(prev_pings) if prev_pings else None

        fault = classify_fault(
            device_status=device.status,
            vpn_connected=site.vpn_connected,
            other_site_devices_down=other_down,
            consecutive_failures=device.consecutive_failures,
            packet_loss_pct=device.packet_loss_pct,
            rtt_ms=rtt,
            prev_rtt_avg=prev_avg,
            device_type=device.device_type
        )

        if fault:
            # Avoid duplicate unresolved alerts
            existing = db.query(Alert).filter(
                Alert.device_id == device.id,
                Alert.resolved == False,
                Alert.fault_type == fault["fault_type"]
            ).first()

            if not existing:
                db.add(Alert(
                    device_id=device.id,
                    site_id=device.site_id,
                    fault_type=fault["fault_type"],
                    severity=fault["severity"],
                    title=fault["title"],
                    message=fault["message"],
                    rca_suggestion="\n".join(fault["rca_steps"]),
                    timestamp=now,
                    resolved=False
                ))

    # Auto-resolve alerts if device is back up
    if device.status == "up" and old_status != "up":
        unresolved = db.query(Alert).filter(
            Alert.device_id == device.id,
            Alert.resolved == False
        ).all()
        for alert in unresolved:
            alert.resolved = True
            alert.resolved_at = now

    db.commit()

    # Broadcast update
    await manager.broadcast({
        "type": "device_update",
        "device": {
            "id": device.id,
            "site_id": device.site_id,
            "name": device.name,
            "status": device.status,
            "rtt_ms": device.rtt_ms,
            "packet_loss_pct": device.packet_loss_pct,
            "last_seen": device.last_seen.isoformat() if device.last_seen else None,
            "consecutive_failures": device.consecutive_failures,
        }
    })


async def monitoring_loop():
    """Main monitoring loop - checks all devices every 15 seconds"""
    await asyncio.sleep(2)  # Let uvicorn finish binding before first check
    while True:
        db = SessionLocal()
        try:
            devices = db.query(Device).all()
            device_ids = [d.id for d in devices]
            db.close()

            # Check devices concurrently in batches
            batch_size = 20
            for i in range(0, len(device_ids), batch_size):
                batch = device_ids[i:i+batch_size]
                tasks = []
                for dev_id in batch:
                    new_db = SessionLocal()
                    tasks.append(check_device(dev_id, new_db))

                await asyncio.gather(*tasks, return_exceptions=True)

                # Sessions are closed inside check_device's finally block

            # Simulate occasional VPN fluctuations
            db2 = SessionLocal()
            sites = db2.query(Site).filter(Site.code != "KR-HQ").all()
            for site in sites:
                if random.random() < 0.02:  # 2% chance of VPN issue
                    site.vpn_connected = not site.vpn_connected
                    site.vpn_latency_ms = random.uniform(20, 300) if site.vpn_connected else None
            db2.commit()
            db2.close()

        except Exception as e:
            print(f"Monitor error: {e}")
        finally:
            try:
                db.close()
            except:
                pass

        await asyncio.sleep(15)  # Check every 15 seconds
