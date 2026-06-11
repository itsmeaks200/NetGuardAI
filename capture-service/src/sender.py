"""Batches completed flows and POSTs them to the backend ingest endpoint."""
import threading
import time
import requests

from . import config


class FlowSender:
    def __init__(self):
        self.buffer = []
        self.lock = threading.Lock()
        self.session = requests.Session()
        self.session.headers.update({"X-Internal-Secret": config.INTERNAL_API_SECRET})
        self._stop = False
        self._timer = threading.Thread(target=self._flush_loop, daemon=True)
        self._timer.start()

    def add(self, flow):
        with self.lock:
            self.buffer.append(flow.to_payload())
            if len(self.buffer) >= config.FLOW_BATCH_SIZE:
                self._flush_locked()

    def _flush_loop(self):
        while not self._stop:
            time.sleep(config.FLOW_FLUSH_INTERVAL)
            with self.lock:
                self._flush_locked()

    def _flush_locked(self):
        if not self.buffer:
            return
        batch, self.buffer = self.buffer, []
        try:
            resp = self.session.post(config.BACKEND_INGEST_URL, json={"flows": batch}, timeout=5)
            if resp.status_code >= 300:
                print(f"[sender] ingest returned {resp.status_code}: {resp.text[:200]}")
        except requests.RequestException as exc:
            print(f"[sender] ingest failed ({exc}); dropping {len(batch)} flows")

    def close(self):
        self._stop = True
        with self.lock:
            self._flush_locked()
