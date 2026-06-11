"""
Flow model and feature extraction. A flow aggregates packets sharing a 5-tuple
(src ip, dst ip, src port, dst port, protocol) within idle/active timeout windows.
Features mirror the contract in ml-service/app/config.py:FEATURE_ORDER.
"""
import time
import uuid


L4_PROTO = {6: "TCP", 17: "UDP", 1: "ICMP"}
# Well-known application ports → protocol label NetGuard tracks.
APP_PORTS = {80: "HTTP", 443: "HTTPS", 53: "DNS"}


class Flow:
    def __init__(self, key, first_ts):
        self.key = key  # (src, dst, sport, dport, l4)
        self.flow_id = str(uuid.uuid4())
        self.start = first_ts
        self.last = first_ts
        self.packet_count = 0
        self.byte_count = 0
        self.fwd_packets = 0
        self.bwd_packets = 0
        self.packet_sizes = []
        self.flags = {"SYN": 0, "ACK": 0, "FIN": 0, "RST": 0, "PSH": 0, "URG": 0}

    def add(self, ts, size, direction_fwd, tcp_flags):
        self.last = ts
        self.packet_count += 1
        self.byte_count += size
        self.packet_sizes.append(size)
        if direction_fwd:
            self.fwd_packets += 1
        else:
            self.bwd_packets += 1
        for name, present in tcp_flags.items():
            if present:
                self.flags[name] += 1

    def protocol_label(self):
        src, dst, sport, dport, l4 = self.key
        if l4 == "TCP" or l4 == "UDP":
            return APP_PORTS.get(dport) or APP_PORTS.get(sport) or l4
        return l4

    def duration(self):
        return max(self.last - self.start, 1e-6)

    def features(self):
        dur = self.duration()
        return {
            "flowDuration": dur,
            "packetCount": self.packet_count,
            "byteCount": self.byte_count,
            "packetRate": self.packet_count / dur,
            "byteRate": self.byte_count / dur,
            "avgPacketSize": (sum(self.packet_sizes) / len(self.packet_sizes)) if self.packet_sizes else 0.0,
            "fwdPackets": self.fwd_packets,
            "bwdPackets": self.bwd_packets,
            "synCount": self.flags["SYN"],
            "ackCount": self.flags["ACK"],
            "finCount": self.flags["FIN"],
            "rstCount": self.flags["RST"],
            "pshCount": self.flags["PSH"],
            "urgCount": self.flags["URG"],
        }

    def to_payload(self):
        src, dst, sport, dport, _l4 = self.key
        return {
            "flowId": self.flow_id,
            "sourceIP": src,
            "destinationIP": dst,
            "sourcePort": int(sport),
            "destinationPort": int(dport),
            "protocol": self.protocol_label(),
            "features": self.features(),
            "startTime": _iso(self.start),
            "endTime": _iso(self.last),
        }


def _iso(ts):
    return time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(ts))
