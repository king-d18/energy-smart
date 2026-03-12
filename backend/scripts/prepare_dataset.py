from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.append(str(ROOT))

from app.services.data_loader import load_or_create_dataset


def main() -> None:
    bundle = load_or_create_dataset(force_rebuild=True)
    print("Dataset prepared successfully.")
    print(json.dumps(bundle.metadata.__dict__, indent=2))
    print(f"Prepared rows: {len(bundle.frame)}")


if __name__ == "__main__":
    main()
