"""Seed demo data for NMS dashboard"""
import random
from datetime import datetime, timedelta
from .models import Site, Device, PingRecord, Alert
from .database import SessionLocal

SITES = [
    {"code": "KR-HQ", "name": "Korea HQ", "country": "South Korea", "city": "Seoul", "timezone": "Asia/Seoul", "vpn_gateway_ip": "10.0.0.1", "lat": 37.5665, "lon": 126.9780},
    {"code": "US-NY", "name": "New York Office", "country": "USA", "city": "New York", "timezone": "America/New_York", "vpn_gateway_ip": "10.1.0.1", "lat": 40.7128, "lon": -74.0060},
    {"code": "US-LA", "name": "Los Angeles Office", "country": "USA", "city": "Los Angeles", "timezone": "America/Los_Angeles", "vpn_gateway_ip": "10.2.0.1", "lat": 34.0522, "lon": -118.2437},
    {"code": "UK-LN", "name": "London Office", "country": "UK", "city": "London", "timezone": "Europe/London", "vpn_gateway_ip": "10.3.0.1", "lat": 51.5074, "lon": -0.1278},
    {"code": "DE-FR", "name": "Frankfurt Office", "country": "Germany", "city": "Frankfurt", "timezone": "Europe/Berlin", "vpn_gateway_ip": "10.4.0.1", "lat": 50.1109, "lon": 8.6821},
    {"code": "SG-SG", "name": "Singapore Office", "country": "Singapore", "city": "Singapore", "timezone": "Asia/Singapore", "vpn_gateway_ip": "10.5.0.1", "lat": 1.3521, "lon": 103.8198},
    {"code": "JP-TK", "name": "Tokyo Office", "country": "Japan", "city": "Tokyo", "timezone": "Asia/Tokyo", "vpn_gateway_ip": "10.6.0.1", "lat": 35.6762, "lon": 139.6503},
    {"code": "AU-SY", "name": "Sydney Office", "country": "Australia", "city": "Sydney", "timezone": "Australia/Sydney", "vpn_gateway_ip": "10.7.0.1", "lat": -33.8688, "lon": 151.2093},
    {"code": "BR-SP", "name": "São Paulo Office", "country": "Brazil", "city": "São Paulo", "timezone": "America/Sao_Paulo", "vpn_gateway_ip": "10.8.0.1", "lat": -23.5505, "lon": -46.6333},
]

DEVICE_TEMPLATES = [
    {"name": "Core-Router-01", "device_type": "router", "suffix": "1"},
    {"name": "Core-SW-01", "device_type": "switch", "suffix": "2"},
    {"name": "Core-SW-02", "device_type": "switch", "suffix": "3"},
    {"name": "Firewall-01", "device_type": "firewall", "suffix": "4"},
    {"name": "Server-APP-01", "device_type": "server", "suffix": "5"},
    {"name": "Server-FILE-01", "device_type": "server", "suffix": "6"},
    {"name": "AP-Floor1-01", "device_type": "ap", "suffix": "10"},
    {"name": "Terminal-01", "device_type": "terminal", "suffix": "20"},
    {"name": "Terminal-02", "device_type": "terminal", "suffix": "21"},
    {"name": "Terminal-03", "device_type": "terminal", "suffix": "22"},
]


def seed_database():
    db = SessionLocal()
    try:
        if db.query(Site).count() > 0:
            return

        now = datetime.utcnow()

        # Create sites
        sites = []
        for i, s in enumerate(SITES):
            site = Site(
                code=s["code"],
                name=s["name"],
                country=s["country"],
                city=s["city"],
                timezone=s["timezone"],
                vpn_gateway_ip=s["vpn_gateway_ip"],
                vpn_connected=True,
                vpn_latency_ms=random.uniform(20, 180),
                lat=s["lat"],
                lon=s["lon"]
            )
            db.add(site)
            sites.append(site)

        db.flush()

        # Create devices per site
        all_devices = []
        for site in sites:
            idx = SITES.index(next(s for s in SITES if s["code"] == site.code))
            subnet = f"10.{idx}.1"

            for tpl in DEVICE_TEMPLATES:
                status = random.choices(
                    ["up", "up", "up", "up", "warning", "down", "unknown"],
                    weights=[60, 60, 60, 60, 10, 8, 2]
                )[0]

                rtt = random.uniform(10, 180) if status != "down" else None
                loss = 0.0
                if status == "warning":
                    loss = random.uniform(5, 40)
                elif status == "down":
                    loss = 100.0

                consec = 0
                if status == "down":
                    consec = random.randint(3, 15)

                device = Device(
                    site_id=site.id,
                    name=f"{site.code}-{tpl['name']}",
                    hostname=f"{site.code.lower()}-{tpl['name'].lower()}",
                    ip=f"{subnet}.{tpl['suffix']}",
                    device_type=tpl["device_type"],
                    status=status,
                    last_seen=now - timedelta(minutes=random.randint(0, 60)) if status != "down" else now - timedelta(minutes=random.randint(5, 120)),
                    last_check=now - timedelta(seconds=random.randint(0, 30)),
                    rtt_ms=rtt,
                    packet_loss_pct=loss,
                    consecutive_failures=consec,
                    description=f"{tpl['device_type'].capitalize()} at {site.city}"
                )
                db.add(device)
                all_devices.append(device)

        db.flush()

        # Generate ping history (last 60 records per device)
        for device in all_devices:
            for i in range(60):
                ts = now - timedelta(minutes=60-i)
                if device.status == "down" and i > 55:
                    success = False
                    rtt = None
                elif device.status == "warning":
                    success = random.random() > 0.3
                    rtt = random.uniform(50, 300) if success else None
                else:
                    success = random.random() > 0.02
                    rtt = random.uniform(10, device.rtt_ms * 1.5 if device.rtt_ms else 100) if success else None

                db.add(PingRecord(
                    device_id=device.id,
                    timestamp=ts,
                    success=success,
                    rtt_ms=rtt
                ))

        # Generate alerts
        alert_templates = [
            {"fault_type": "hang", "severity": "critical", "title": "Device hang - reboot recommended", "resolved": False},
            {"fault_type": "network", "severity": "warning", "title": "High packet loss detected", "resolved": True},
            {"fault_type": "vpn", "severity": "critical", "title": "VPN tunnel intermittent", "resolved": True},
            {"fault_type": "hardware", "severity": "critical", "title": "Hardware fault suspected", "resolved": False},
            {"fault_type": "network", "severity": "warning", "title": "Latency spike detected", "resolved": True},
        ]

        for alert_tpl in alert_templates:
            device = random.choice(all_devices)
            ts = now - timedelta(hours=random.randint(0, 24))
            alert = Alert(
                device_id=device.id,
                site_id=device.site_id,
                fault_type=alert_tpl["fault_type"],
                severity=alert_tpl["severity"],
                title=f"[{device.name}] {alert_tpl['title']}",
                message=f"Detected on {device.name} at {device.ip}",
                rca_suggestion="Follow RCA steps in device detail",
                timestamp=ts,
                resolved=alert_tpl["resolved"],
                resolved_at=ts + timedelta(minutes=30) if alert_tpl["resolved"] else None
            )
            db.add(alert)

        db.commit()
        print("Database seeded with demo data")

    except Exception as e:
        db.rollback()
        print(f"Seed error: {e}")
    finally:
        db.close()
