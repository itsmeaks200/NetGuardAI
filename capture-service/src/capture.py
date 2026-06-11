"""
Packet sources feeding the FlowManager:
  - live:      Scapy live sniff on an interface (needs NET_RAW / root)
  - pcap:      replay packets from a .pcap file
  - synthetic: generate benign + attack traffic patterns (default; runs anywhere)

Each source normalizes a packet into:
  (ts, src, dst, sport, dport, l4, size, tcp_flags)
and calls flow_manager.handle_packet(...).
"""
import random
import time

from . import config


def _tcp_flags_from_scapy(pkt):
    flags = {"SYN": 0, "ACK": 0, "FIN": 0, "RST": 0, "PSH": 0, "URG": 0}
    try:
        from scapy.layers.inet import TCP

        if pkt.haslayer(TCP):
            f = pkt[TCP].flags
            flags["SYN"] = int(bool(f & 0x02))
            flags["ACK"] = int(bool(f & 0x10))
            flags["FIN"] = int(bool(f & 0x01))
            flags["RST"] = int(bool(f & 0x04))
            flags["PSH"] = int(bool(f & 0x08))
            flags["URG"] = int(bool(f & 0x20))
    except Exception:
        pass
    return flags


def _handle_scapy(pkt, flow_manager):
    from scapy.layers.inet import IP, TCP, UDP

    if not pkt.haslayer(IP):
        return
    ip = pkt[IP]
    l4 = {6: "TCP", 17: "UDP", 1: "ICMP"}.get(ip.proto, str(ip.proto))
    sport = pkt[TCP].sport if pkt.haslayer(TCP) else (pkt[UDP].sport if pkt.haslayer(UDP) else 0)
    dport = pkt[TCP].dport if pkt.haslayer(TCP) else (pkt[UDP].dport if pkt.haslayer(UDP) else 0)
    flow_manager.handle_packet(
        time.time(), ip.src, ip.dst, sport, dport, l4, len(pkt), _tcp_flags_from_scapy(pkt)
    )


def run_live(flow_manager):
    from scapy.all import sniff

    print(f"[capture] live sniffing on {config.CAPTURE_INTERFACE}")
    sniff(iface=config.CAPTURE_INTERFACE, prn=lambda p: _handle_scapy(p, flow_manager), store=False)


def run_pcap(flow_manager):
    from scapy.all import PcapReader

    print(f"[capture] replaying {config.PCAP_PATH}")
    with PcapReader(config.PCAP_PATH) as reader:
        for pkt in reader:
            _handle_scapy(pkt, flow_manager)
            flow_manager.expire()
    flow_manager.flush_all()


def run_synthetic(flow_manager):
    """Generate a realistic mix of benign and attack traffic to exercise the pipeline."""
    print("[capture] synthetic traffic generator")
    benign_src = [f"192.168.1.{i}" for i in range(10, 40)]
    dst = "10.0.0.5"
    attackers = ["185.100.87.23", "45.22.11.4", "103.74.19.8"]

    def flags(syn=0, ack=0, fin=0, rst=0, psh=0, urg=0):
        return {"SYN": syn, "ACK": ack, "FIN": fin, "RST": rst, "PSH": psh, "URG": urg}

    while True:
        now = time.time()
        # Benign web traffic.
        for _ in range(random.randint(20, 60)):
            src = random.choice(benign_src)
            sport = random.randint(1024, 65535)
            flow_manager.handle_packet(now, src, dst, sport, 443, "TCP", random.randint(80, 1500), flags(ack=1, psh=1))

        # Occasional SYN flood (DDoS) from an attacker.
        if random.random() < 0.3:
            atk = random.choice(attackers)
            for _ in range(1200):
                flow_manager.handle_packet(now, atk, dst, random.randint(1024, 65535), 80, "TCP", 60, flags(syn=1))

        # Occasional port scan.
        if random.random() < 0.3:
            atk = random.choice(attackers)
            for port in range(1, 60):
                flow_manager.handle_packet(now, atk, dst, 44444, port, "TCP", 60, flags(syn=1))

        flow_manager.expire()
        time.sleep(1.0)


def run(flow_manager):
    mode = config.CAPTURE_MODE
    if mode == "live":
        run_live(flow_manager)
    elif mode == "pcap":
        run_pcap(flow_manager)
    else:
        run_synthetic(flow_manager)
