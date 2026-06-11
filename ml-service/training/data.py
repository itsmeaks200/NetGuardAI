"""
Dataset loading for CIC-IDS2017 plus a synthetic generator.

CIC-IDS2017 ships as several labeled CSVs. We map its fine-grained labels onto NetGuard's
seven canonical classes, select the subset of features NetGuard extracts at runtime, and
return an (X, y) frame. When the dataset isn't available, `synthetic()` generates a
class-separable dataset so the full training + evaluation pipeline runs anywhere.
"""
import glob
import os
import numpy as np
import pandas as pd

from app.config import FEATURE_ORDER, ATTACK_CLASSES

# CIC-IDS2017 label -> NetGuard class.
LABEL_MAP = {
    "BENIGN": "BENIGN",
    "DDoS": "DDOS",
    "DoS Hulk": "DDOS",
    "DoS GoldenEye": "DDOS",
    "DoS slowloris": "DDOS",
    "DoS Slowhttptest": "DDOS",
    "FTP-Patator": "BRUTE_FORCE",
    "SSH-Patator": "BRUTE_FORCE",
    "Bot": "BOTNET",
    "PortScan": "PORT_SCAN",
    "Infiltration": "INFILTRATION",
    "Web Attack � Brute Force": "WEB_ATTACK",
    "Web Attack � XSS": "WEB_ATTACK",
    "Web Attack � Sql Injection": "WEB_ATTACK",
    "Heartbleed": "INFILTRATION",
}

# Map CIC-IDS2017 column names -> NetGuard feature keys (best-effort).
CIC_COLUMN_MAP = {
    "Flow Duration": "flowDuration",
    "Total Fwd Packets": "fwdPackets",
    "Total Backward Packets": "bwdPackets",
    "Flow Packets/s": "packetRate",
    "Flow Bytes/s": "byteRate",
    "Average Packet Size": "avgPacketSize",
    "SYN Flag Count": "synCount",
    "ACK Flag Count": "ackCount",
    "FIN Flag Count": "finCount",
    "RST Flag Count": "rstCount",
    "PSH Flag Count": "pshCount",
    "URG Flag Count": "urgCount",
}


def load_cic(data_dir: str) -> pd.DataFrame:
    csvs = glob.glob(os.path.join(data_dir, "*.csv"))
    if not csvs:
        raise FileNotFoundError(f"No CSVs found in {data_dir}")
    frames = []
    for path in csvs:
        df = pd.read_csv(path, low_memory=False)
        df.columns = [c.strip() for c in df.columns]
        df = df.rename(columns=CIC_COLUMN_MAP)
        label_col = "Label" if "Label" in df.columns else df.columns[-1]
        df["label"] = df[label_col].astype(str).str.strip().map(LABEL_MAP)
        df = df.dropna(subset=["label"])

        # Derive features NetGuard computes that CIC doesn't name identically.
        if "packetCount" not in df.columns:
            df["packetCount"] = df.get("fwdPackets", 0) + df.get("bwdPackets", 0)
        if "byteCount" not in df.columns and "byteRate" in df.columns and "flowDuration" in df.columns:
            df["byteCount"] = df["byteRate"].fillna(0) * (df["flowDuration"].fillna(0) / 1_000_000.0)

        for col in FEATURE_ORDER:
            if col not in df.columns:
                df[col] = 0.0
        frames.append(df[FEATURE_ORDER + ["label"]])

    data = pd.concat(frames, ignore_index=True)
    data = data.replace([np.inf, -np.inf], np.nan).fillna(0.0)
    return data


def synthetic(n_per_class: int = 4000, seed: int = 42) -> pd.DataFrame:
    """Generate a class-separable synthetic dataset over NetGuard's feature space."""
    rng = np.random.default_rng(seed)
    rows = []

    def sample(label, **stats):
        row = {f: max(0.0, rng.normal(stats.get(f, (5, 2))[0], stats.get(f, (5, 2))[1])) for f in FEATURE_ORDER}
        row["label"] = label
        return row

    profiles = {
        "BENIGN": dict(flowDuration=(2.0, 1.0), packetRate=(80, 30), byteRate=(8000, 3000), synCount=(2, 1), packetCount=(40, 15)),
        "DDOS": dict(flowDuration=(0.05, 0.02), packetRate=(8000, 1500), byteRate=(2_000_000, 500_000), synCount=(1500, 300), packetCount=(5000, 1000)),
        "PORT_SCAN": dict(flowDuration=(0.02, 0.01), packetRate=(3000, 800), byteRate=(40000, 10000), synCount=(800, 200), packetCount=(60, 20)),
        "BRUTE_FORCE": dict(flowDuration=(3.0, 1.0), packetRate=(300, 80), rstCount=(120, 30), ackCount=(400, 100), packetCount=(300, 80)),
        "BOTNET": dict(flowDuration=(5.0, 2.0), packetRate=(200, 60), byteRate=(60000, 20000), pshCount=(80, 20), packetCount=(150, 40)),
        "INFILTRATION": dict(flowDuration=(10.0, 4.0), packetRate=(50, 20), byteRate=(120000, 40000), packetCount=(120, 40)),
        "WEB_ATTACK": dict(flowDuration=(1.5, 0.5), packetRate=(150, 40), byteRate=(30000, 8000), pshCount=(40, 15), packetCount=(90, 30)),
    }

    for label in ATTACK_CLASSES:
        for _ in range(n_per_class):
            rows.append(sample(label, **profiles[label]))

    df = pd.DataFrame(rows)
    return df.sample(frac=1.0, random_state=seed).reset_index(drop=True)
