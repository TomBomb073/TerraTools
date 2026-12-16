"""Make screen capture, window coordinates, and mouse clicks use the same pixels."""

import sys


def enable_dpi() -> None:
    if sys.platform != "win32":
        return
    try:
        import ctypes

        # Per-monitor v2. Must run before Tk (and customtkinter) creates a window.
        ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except Exception:
        try:
            import ctypes

            ctypes.windll.user32.SetProcessDPIAware()
        except Exception:
            return
