import { cloneElement, useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from "react";

export function Tooltip({
  content,
  children,
  delay = 400,
}: {
  content: ReactNode;
  children: ReactElement<{ onMouseEnter?: (event: MouseEvent) => void; onMouseLeave?: () => void }>;
  delay?: number;
}) {
  const [place, setPlace] = useState<{ x: number; y: number } | null>(null);
  const timer = useRef<number | null>(null);

  function show(event: MouseEvent) {
    const target = event.currentTarget as HTMLElement;
    const x = Math.min(event.clientX + 14, window.innerWidth - 340);
    const y = Math.min(event.clientY + 18, window.innerHeight - 160);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (target.matches(":hover")) setPlace({ x: Math.max(8, x), y: Math.max(8, y) });
    }, delay);
  }

  function hide() {
    if (timer.current) window.clearTimeout(timer.current);
    setPlace(null);
  }

  return (
    <>
      {cloneElement(children, {
        onMouseEnter: (event: MouseEvent) => {
          children.props.onMouseEnter?.(event);
          show(event);
        },
        onMouseLeave: () => {
          children.props.onMouseLeave?.();
          hide();
        },
      })}
      {place && (
        <div className="tip" style={{ left: place.x, top: place.y }} role="tooltip">
          {content}
        </div>
      )}
    </>
  );
}
