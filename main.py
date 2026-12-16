"""Launch TerraTools.

From this folder:

    python -m venv .venv
    .venv\\Scripts\\activate
    pip install -r requirements.txt
    python main.py
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from terratools.dpi import enable_dpi

enable_dpi()

from terratools.app import run

if __name__ == "__main__":
    run()
