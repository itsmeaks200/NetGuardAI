"""Capture service configuration from environment."""
import os

CAPTURE_MODE = os.getenv("CAPTURE_MODE", "synthetic")  # live | pcap | synthetic
CAPTURE_INTERFACE = os.getenv("CAPTURE_INTERFACE", "eth0")
PCAP_PATH = os.getenv("PCAP_PATH", "/data/sample.pcap")

FLOW_IDLE_TIMEOUT = int(os.getenv("FLOW_IDLE_TIMEOUT", "15"))      # seconds since last packet
FLOW_ACTIVE_TIMEOUT = int(os.getenv("FLOW_ACTIVE_TIMEOUT", "120")) # max flow lifetime

BACKEND_INGEST_URL = os.getenv("BACKEND_INGEST_URL", "http://localhost:4000/internal/flows/ingest")
INTERNAL_API_SECRET = os.getenv("INTERNAL_API_SECRET", "change-me-internal-secret")
FLOW_BATCH_SIZE = int(os.getenv("FLOW_BATCH_SIZE", "50"))
FLOW_FLUSH_INTERVAL = float(os.getenv("FLOW_FLUSH_INTERVAL", "2.0"))  # seconds
