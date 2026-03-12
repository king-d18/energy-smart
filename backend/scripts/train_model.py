from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.append(str(ROOT))

from app.services.model_service import model_service


def main() -> None:
    artifacts = model_service.train(force=True)
    print("Model trained successfully.")
    print(json.dumps(artifacts.metrics, indent=2))


if __name__ == "__main__":
    main()
