"""
Flow Generation Engine. Maintains active flows keyed by a direction-normalized 5-tuple
and expires them on idle or active timeout, emitting completed flows to a callback.
"""
import time
from .flow import Flow
from . import config


def normalize_key(src, dst, sport, dport, l4):
    """Direction-normalized key so both directions of a conversation map to one flow."""
    if (src, sport) <= (dst, dport):
        return (src, dst, sport, dport, l4), True
    return (dst, src, dport, sport, l4), False


class FlowManager:
    def __init__(self, on_flow_complete):
        self.flows = {}
        self.on_flow_complete = on_flow_complete

    def handle_packet(self, ts, src, dst, sport, dport, l4, size, tcp_flags):
        key, is_fwd = normalize_key(src, dst, sport, dport, l4)
        flow = self.flows.get(key)
        if flow is None:
            flow = Flow(key, ts)
            self.flows[key] = flow
        flow.add(ts, size, is_fwd, tcp_flags)

        # TCP teardown (FIN/RST) closes a flow immediately.
        if l4 == "TCP" and (tcp_flags.get("FIN") or tcp_flags.get("RST")):
            self._complete(key)

    def expire(self, now=None):
        now = now or time.time()
        for key in list(self.flows.keys()):
            flow = self.flows[key]
            if (now - flow.last) >= config.FLOW_IDLE_TIMEOUT or (now - flow.start) >= config.FLOW_ACTIVE_TIMEOUT:
                self._complete(key)

    def flush_all(self):
        for key in list(self.flows.keys()):
            self._complete(key)

    def _complete(self, key):
        flow = self.flows.pop(key, None)
        if flow and flow.packet_count > 0:
            self.on_flow_complete(flow)
