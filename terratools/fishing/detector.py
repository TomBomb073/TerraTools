"""Find the bobber in a captured frame and draw it back onto the preview."""

import cv2
import numpy as np

from terratools.fishing.logic import Detection


def locate_bobber(
    frame_bgr: np.ndarray,
    target_bgr: tuple[int, int, int],
    tolerance: int,
    previous: tuple[float, float] | None = None,
) -> Detection | None:
    """Largest blob near the sampled color. Prefer the blob we were already tracking."""
    if frame_bgr.size == 0:
        return None

    target = np.array(target_bgr, dtype=np.int16).reshape(1, 1, 3)
    distance = np.max(np.abs(frame_bgr.astype(np.int16) - target), axis=2)
    mask = (distance <= int(tolerance)).astype(np.uint8) * 255
    kernel = np.ones((3, 3), np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    height, width = frame_bgr.shape[:2]
    near = max(80.0, 0.3 * max(width, height))
    near_sq = near * near

    best: Detection | None = None
    best_key: tuple | None = None
    for contour in contours:
        area = float(cv2.contourArea(contour))
        if area < 6 or area > 2500:
            continue
        x, y, w, h = cv2.boundingRect(contour)
        moments = cv2.moments(contour)
        if moments["m00"]:
            cx = float(moments["m10"] / moments["m00"])
            cy = float(moments["m01"] / moments["m00"])
        else:
            cx = x + w / 2.0
            cy = y + h / 2.0
        found = Detection(cx, cy, int(x), int(y), int(w), int(h), area)
        if previous is None:
            key = (-area,)
        else:
            dist_sq = (cx - previous[0]) ** 2 + (cy - previous[1]) ** 2
            # While locked on, ignore distant blobs so a dip that leaves the color
            # match can register as "gone" instead of jumping to noise.
            if dist_sq > near_sq:
                continue
            key = (dist_sq,)
        if best is None or key < best_key:
            best = found
            best_key = key
    return best


def render_preview(
    frame_bgr: np.ndarray,
    detection: Detection | None,
    trail: list[tuple[int, int]],
    baseline_y: float | None,
    bite: bool,
) -> np.ndarray:
    """BGR frame with the cast point, trail, resting line, and hook box."""
    out = frame_bgr.copy()
    height, width = out.shape[:2]
    cast = (width // 2, height // 2)
    cv2.drawMarker(
        out,
        cast,
        (80, 190, 255),
        markerType=cv2.MARKER_CROSS,
        markerSize=18,
        thickness=1,
        line_type=cv2.LINE_AA,
    )

    if len(trail) >= 2:
        points = np.array(trail, dtype=np.int32).reshape(-1, 1, 2)
        cv2.polylines(out, [points], False, (120, 210, 90), 2, cv2.LINE_AA)

    if baseline_y is not None:
        y = int(round(baseline_y))
        if 0 <= y < height:
            cv2.line(out, (0, y), (width - 1, y), (170, 170, 170), 1, cv2.LINE_AA)

    if detection is not None:
        color = (50, 60, 235) if bite else (90, 210, 120)
        x2 = detection.x + detection.w
        y2 = detection.y + detection.h
        cv2.rectangle(out, (detection.x, detection.y), (x2, y2), color, 2, cv2.LINE_AA)
        center = (int(round(detection.cx)), int(round(detection.cy)))
        cv2.drawMarker(
            out,
            center,
            color,
            markerType=cv2.MARKER_CROSS,
            markerSize=14,
            thickness=2,
            line_type=cv2.LINE_AA,
        )
        if width >= 80:
            text_y = detection.y - 6 if detection.y > 16 else y2 + 14
            cv2.putText(
                out,
                "hook",
                (detection.x, max(12, text_y)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.45,
                color,
                1,
                cv2.LINE_AA,
            )
    return out


def sample_color(frame_bgr: np.ndarray, x: int, y: int, radius: int = 2) -> tuple[int, int, int] | None:
    height, width = frame_bgr.shape[:2]
    if width == 0 or height == 0:
        return None
    x = min(max(int(x), 0), width - 1)
    y = min(max(int(y), 0), height - 1)
    x0 = max(0, x - radius)
    x1 = min(width, x + radius + 1)
    y0 = max(0, y - radius)
    y1 = min(height, y + radius + 1)
    patch = frame_bgr[y0:y1, x0:x1]
    if patch.size == 0:
        return None
    median = np.median(patch.reshape(-1, 3), axis=0)
    return int(median[0]), int(median[1]), int(median[2])
