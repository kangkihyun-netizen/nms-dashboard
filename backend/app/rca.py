"""Root Cause Analysis Engine"""
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta


def classify_fault(
    device_status: str,
    vpn_connected: bool,
    other_site_devices_down: bool,
    consecutive_failures: int,
    packet_loss_pct: float,
    rtt_ms: Optional[float],
    prev_rtt_avg: Optional[float],
    device_type: str
) -> Dict[str, Any]:
    """
    Classify the fault type and return RCA steps.
    Returns: {fault_type, severity, title, message, rca_steps, suggested_action}
    """

    if device_status == "up":
        if packet_loss_pct > 30:
            return {
                "fault_type": "network",
                "severity": "warning",
                "title": f"High packet loss detected",
                "message": f"Packet loss {packet_loss_pct:.0f}% - network degradation",
                "rca_steps": [
                    "1. Check network utilization on the path",
                    "2. Inspect QoS settings on VPN tunnel",
                    "3. Check for bandwidth saturation at site router",
                    "4. Review error counters on intermediate switches"
                ],
                "suggested_action": "monitor"
            }
        if rtt_ms and prev_rtt_avg and rtt_ms > prev_rtt_avg * 3:
            return {
                "fault_type": "network",
                "severity": "warning",
                "title": "Latency spike detected",
                "message": f"RTT {rtt_ms:.0f}ms (normal: {prev_rtt_avg:.0f}ms)",
                "rca_steps": [
                    "1. Check VPN tunnel utilization",
                    "2. Verify ISP link quality at remote site",
                    "3. Check for traffic storms or broadcast issues",
                    "4. Review routing table for suboptimal paths"
                ],
                "suggested_action": "monitor"
            }
        return None

    # Device is DOWN
    if not vpn_connected:
        return {
            "fault_type": "vpn",
            "severity": "critical",
            "title": "VPN tunnel down - site unreachable",
            "message": "Cannot reach site - VPN tunnel is disconnected",
            "rca_steps": [
                "1. Check VPN gateway status at Korea HQ",
                "2. Verify remote site internet connection",
                "3. Check VPN peer configuration (IKE/IPSec)",
                "4. Review firewall rules for VPN traffic (UDP 500, 4500)",
                "5. Contact local ISP if internet link is down",
                "6. Check VPN logs for authentication errors"
            ],
            "suggested_action": "escalate_vpn"
        }

    if other_site_devices_down:
        return {
            "fault_type": "network",
            "severity": "critical",
            "title": "Site-wide network outage",
            "message": "Multiple devices at this site are unreachable",
            "rca_steps": [
                "1. VPN is UP - check site local network",
                "2. Verify site core switch/router is operational",
                "3. Check power status at remote site",
                "4. Inspect upstream network equipment",
                "5. Contact local site staff for physical inspection",
                "6. Check if DHCP server is functioning"
            ],
            "suggested_action": "site_inspection"
        }

    # Single device down, VPN is up, other devices ok
    if consecutive_failures >= 10:
        # Long-term failure pattern
        if device_type in ["terminal", "server"]:
            return {
                "fault_type": "hardware",
                "severity": "critical",
                "title": "Hardware fault suspected",
                "message": f"Device unresponsive for extended period ({consecutive_failures} consecutive failures)",
                "rca_steps": [
                    "1. VPN OK, other devices OK - isolated device failure",
                    "2. Attempted remote reboot may not help (hardware issue)",
                    "3. Check power supply unit (PSU) status",
                    "4. Verify physical network cable connection",
                    "5. Check for hardware error LEDs on device",
                    "6. Schedule on-site hardware inspection/replacement"
                ],
                "suggested_action": "hardware_inspection"
            }

    if consecutive_failures >= 3:
        return {
            "fault_type": "hang",
            "severity": "critical",
            "title": "Device hang - reboot recommended",
            "message": f"Device is not responding ({consecutive_failures} failed pings). Network is OK - device may be frozen",
            "rca_steps": [
                "1. VPN tunnel is UP - network path is OK",
                "2. Other devices at site are responding normally",
                "3. This specific device is not responding",
                "4. Likely cause: Device OS hang / memory issue",
                "★ RECOMMENDED ACTION: Send remote reboot command",
                "5. If reboot fails: Check device power and console",
                "6. After reboot: Monitor for recurrence (may indicate failing hardware)"
            ],
            "suggested_action": "reboot"
        }

    return {
        "fault_type": "network",
        "severity": "warning",
        "title": "Device not responding",
        "message": f"Ping failed ({consecutive_failures} failures) - monitoring",
        "rca_steps": [
            "1. Ping failed - verifying if transient issue",
            "2. VPN is connected, continuing to monitor",
            "3. Check if maintenance is scheduled for this device",
            "4. Will escalate if failures continue"
        ],
        "suggested_action": "monitor"
    }


def get_rca_html(rca_steps: List[str], suggested_action: str) -> str:
    """Format RCA steps as HTML-friendly text"""
    return "\n".join(rca_steps)
