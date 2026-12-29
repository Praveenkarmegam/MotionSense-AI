from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ML = ROOT / "ml"
CHECKPOINT = ML / "models/har_cnn.pth"
SAMPLES = ML / "data/samples"
RESULTS = ML / "results"
CHANNELS = [f"{sensor}_{axis}" for sensor in ("body_acc", "total_acc", "body_gyro") for axis in "xyz"]
STEPS = 128
MAX_FILE = 65536
