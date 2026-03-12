from pathlib import Path

APP_NAME = "AI Smart City Energy Intelligence Platform API"
APP_VERSION = "1.0.0"

BASE_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BASE_DIR.parent
DATA_DIR = BASE_DIR / "data"
TRAINED_DIR = BASE_DIR / "trained"

DATASET_PATH = DATA_DIR / "city_energy_dataset.csv"
DATASET_METADATA_PATH = DATA_DIR / "city_energy_dataset.meta.json"
MODEL_PATH = TRAINED_DIR / "energy_model.joblib"
METRICS_PATH = TRAINED_DIR / "model_metrics.json"
DATABASE_PATH = DATA_DIR / "energy_control.db"

RAW_DATA_DIRECTORIES = (PROJECT_ROOT, DATA_DIR)

CITY_CENTER = (12.9716, 77.5946)

ZONE_COORDINATES = {
    "Residential": (12.9752, 77.6015),
    "Industrial": (12.9611, 77.6457),
    "Commercial": (12.9688, 77.5901),
    "IT Corridor": (12.9279, 77.6762),
    "EV Charging Zone": (12.9821, 77.6283),
}

ZONES = list(ZONE_COORDINATES.keys())
