# NetGuard Capture Service

Packet capture + Flow Generation Engine. Captures packets, assembles them into flows by
direction-normalized 5-tuple with idle/active timeouts, extracts the feature vector, and
POSTs batches to the backend ingest endpoint (`/internal/flows/ingest`, shared-secret
guarded).

## Modes (`CAPTURE_MODE`)
| Mode        | Description                                              | Privileges        |
|-------------|----------------------------------------------------------|-------------------|
| `synthetic` | Generates benign + attack traffic (default). Runs anywhere. | none           |
| `pcap`      | Replays `PCAP_PATH`.                                      | none              |
| `live`      | Scapy live sniff on `CAPTURE_INTERFACE`.                  | NET_RAW / root    |

## Run locally
```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Synthetic (no root needed):
CAPTURE_MODE=synthetic BACKEND_INGEST_URL=http://localhost:4000/internal/flows/ingest \
INTERNAL_API_SECRET=change-me-internal-secret python -m src.main
```

## Live capture (Linux)
Set `CAPTURE_MODE=live`, `CAPTURE_INTERFACE=<iface>`, and in `docker-compose.yml`
uncomment `network_mode: host` + `cap_add: [NET_RAW, NET_ADMIN]`.

## Feature contract
The emitted `features` object matches `ml-service/app/config.py:FEATURE_ORDER`. Keep the
three in sync (capture → backend → ML).
