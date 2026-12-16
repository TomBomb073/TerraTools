import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

const claimListeners = new Set<(id: string) => void>();

function claimDetail(id: string) {
  claimListeners.forEach((listener) => listener(id));
}

export function HoverDetail({
  label,
  detail,
  className,
  children,
}: {
  label: string;
  detail: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const detailId = useId();
  const openRef = useRef(false);
  openRef.current = open;

  useEffect(() => {
    function onClaim(id: string) {
      if (id !== detailId && openRef.current) setOpen(false);
    }
    claimListeners.add(onClaim);
    return () => {
      claimListeners.delete(onClaim);
    };
  }, [detailId]);

  useEffect(() => {
    if (open) claimDetail(detailId);
  }, [open, detailId]);

  function placeCard() {
    const root = rootRef.current;
    const card = cardRef.current;
    if (!root || !card) return;
    const rect = root.getBoundingClientRect();
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const gap = 8;
    const margin = 8;
    const panel = root.closest(".potion-layout")?.querySelector(".potion-side")?.getBoundingClientRect();
    const rightLimit = panel && rect.right <= panel.left + 4 ? panel.left - gap : window.innerWidth - margin;
    const spaceRight = rightLimit - rect.right;
    const spaceLeft = rect.left - margin;
    let left: number;
    let top = rect.top;
    if (spaceRight >= width) left = rect.right + gap;
    else if (spaceLeft >= width) left = rect.left - width - gap;
    else {
      left = Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin);
      top = rect.bottom + gap;
      if (top + height > window.innerHeight - margin) top = rect.top - height - gap;
    }
    if (top + height > window.innerHeight - margin) top = Math.max(margin, window.innerHeight - height - margin);
    if (top < margin) top = margin;
    setPlace({ left, top });
  }

  useLayoutEffect(() => {
    if (!open) {
      setPlace(null);
      return;
    }
    placeCard();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (pinRef.current?.contains(target) || cardRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onMove() {
      placeCard();
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={`hover-detail${className ? ` ${className}` : ""}`}
    >
      {children}
      <button
        ref={pinRef}
        type="button"
        className="detail-pin"
        aria-expanded={open}
        aria-label={`Details for ${label}`}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
      >
        i
      </button>
      {open && (
        <div
          ref={cardRef}
          className="detail-card"
          role="region"
          aria-label={`${label} details`}
          style={place ? { left: place.left, top: place.top } : { left: 0, top: 0, visibility: "hidden" }}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {detail}
        </div>
      )}
    </div>
  );
}
