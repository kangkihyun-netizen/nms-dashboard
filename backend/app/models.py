from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from .database import Base

class Site(Base):
    __tablename__ = "sites"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(10), unique=True, index=True)
    name = Column(String(100))
    country = Column(String(50))
    city = Column(String(50))
    timezone = Column(String(50))
    vpn_gateway_ip = Column(String(20))
    vpn_connected = Column(Boolean, default=True)
    vpn_latency_ms = Column(Float, nullable=True)
    lat = Column(Float)
    lon = Column(Float)
    devices = relationship("Device", back_populates="site", cascade="all, delete-orphan")

class Device(Base):
    __tablename__ = "devices"
    id = Column(Integer, primary_key=True, index=True)
    site_id = Column(Integer, ForeignKey("sites.id"))
    name = Column(String(100))
    hostname = Column(String(100))
    ip = Column(String(20))
    device_type = Column(String(20))  # router, switch, server, terminal, firewall, ap
    status = Column(String(20), default="unknown")  # up, down, warning, unknown
    last_seen = Column(DateTime, nullable=True)
    last_check = Column(DateTime, nullable=True)
    rtt_ms = Column(Float, nullable=True)
    packet_loss_pct = Column(Float, default=0.0)
    consecutive_failures = Column(Integer, default=0)
    description = Column(String(200), nullable=True)
    site = relationship("Site", back_populates="devices")
    ping_history = relationship("PingRecord", back_populates="device", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="device", cascade="all, delete-orphan")

class PingRecord(Base):
    __tablename__ = "ping_records"
    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(Integer, ForeignKey("devices.id"))
    timestamp = Column(DateTime, default=datetime.utcnow)
    success = Column(Boolean)
    rtt_ms = Column(Float, nullable=True)
    device = relationship("Device", back_populates="ping_history")

class Alert(Base):
    __tablename__ = "alerts"
    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(Integer, ForeignKey("devices.id"), nullable=True)
    site_id = Column(Integer, ForeignKey("sites.id"))
    fault_type = Column(String(20))  # network, vpn, hang, hardware, unknown
    severity = Column(String(20))    # info, warning, critical
    title = Column(String(200))
    message = Column(Text)
    rca_suggestion = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    resolved = Column(Boolean, default=False)
    resolved_at = Column(DateTime, nullable=True)
    device = relationship("Device", back_populates="alerts")
