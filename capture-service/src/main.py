"""Capture service entrypoint: wires the packet source → flow manager → sender."""
import signal
import sys

from . import config
from .flow_manager import FlowManager
from .sender import FlowSender
from .capture import run


def main():
    print(f"[capture] starting in {config.CAPTURE_MODE} mode → {config.BACKEND_INGEST_URL}")
    sender = FlowSender()
    manager = FlowManager(on_flow_complete=sender.add)

    def shutdown(*_):
        print("[capture] shutting down…")
        manager.flush_all()
        sender.close()
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    try:
        run(manager)
    except KeyboardInterrupt:
        shutdown()


if __name__ == "__main__":
    main()
