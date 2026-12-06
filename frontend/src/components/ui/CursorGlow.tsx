import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "./cn";

const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, [role="tab"], [role="switch"], [role="radio"], [data-spotlight-card]';

export function AmbientMesh() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Top-left diffused indigo crystal bloom */}
      <div
        style={{
          background:
            "radial-gradient(circle, rgb(var(--accent-primary) / 0.13) 0%, rgb(var(--accent-primary) / 0.04) 45%, transparent 72%)",
        }}
        className="absolute -left-32 -top-32 h-[560px] w-[560px] rounded-full blur-2xl"
      />
      {/* Top-right soft violet-lavender bloom */}
      <div
        style={{
          background:
            "radial-gradient(circle, rgba(139, 92, 246, 0.1) 0%, rgba(139, 92, 246, 0.03) 45%, transparent 72%)",
        }}
        className="absolute -right-28 top-12 h-[500px] w-[500px] rounded-full blur-2xl"
      />
      {/* Bottom-center calm emerald sanctuary bloom */}
      <div
        style={{
          background:
            "radial-gradient(circle, rgb(var(--status-success) / 0.09) 0%, rgb(var(--status-success) / 0.02) 45%, transparent 72%)",
        }}
        className="absolute -bottom-40 left-1/3 h-[520px] w-[520px] rounded-full blur-2xl"
      />
    </div>
  );
}

export function CursorGlow() {
  const [enabled, setEnabled] = useState(false);
  const auraRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const finePointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateCapability = () => {
      setEnabled(Boolean(finePointer.matches && !reducedMotion.matches));
    };

    updateCapability();
    finePointer.addEventListener?.("change", updateCapability);
    reducedMotion.addEventListener?.("change", updateCapability);

    return () => {
      finePointer.removeEventListener?.("change", updateCapability);
      reducedMotion.removeEventListener?.("change", updateCapability);
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let targetX = -200;
    let targetY = -200;
    let currentX = -200;
    let currentY = -200;
    let visible = false;
    let hoveringInteractive = false;
    let pressed = false;
    let rafId: number | null = null;

    const applyRingState = () => {
      const ring = ringRef.current;
      if (!ring) {
        return;
      }
      ring.style.opacity = visible ? "1" : "0";
      ring.dataset.interactive = hoveringInteractive ? "true" : "false";
      ring.dataset.pressed = pressed ? "true" : "false";
    };

    const tick = () => {
      const dx = targetX - currentX;
      const dy = targetY - currentY;
      currentX += dx * 0.22;
      currentY += dy * 0.22;

      const aura = auraRef.current;
      const ring = ringRef.current;

      if (aura) {
        aura.style.opacity = visible ? "1" : "0";
        aura.style.transform = `translate3d(${targetX - 190}px, ${targetY - 190}px, 0)`;
      }

      if (ring) {
        const scale = pressed ? 0.82 : hoveringInteractive ? 1.48 : 1;
        ring.style.transform = `translate3d(${currentX - 14}px, ${currentY - 14}px, 0) scale(${scale})`;
      }

      if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const scheduleTick = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        currentX = targetX;
        currentY = targetY;
        visible = true;
      }

      const targetEl = event.target instanceof Element ? event.target : null;
      const nextInteractive = Boolean(targetEl?.closest(INTERACTIVE_SELECTOR));
      if (nextInteractive !== hoveringInteractive) {
        hoveringInteractive = nextInteractive;
      }
      applyRingState();
      scheduleTick();
    };

    const handlePointerDown = () => {
      pressed = true;
      applyRingState();
      scheduleTick();
    };

    const handlePointerUp = () => {
      pressed = false;
      applyRingState();
      scheduleTick();
    };

    const handlePointerLeaveWindow = () => {
      visible = false;
      applyRingState();
      if (auraRef.current) {
        auraRef.current.style.opacity = "0";
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerup", handlePointerUp, { passive: true });
    document.documentElement.addEventListener("mouseleave", handlePointerLeaveWindow);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      document.documentElement.removeEventListener("mouseleave", handlePointerLeaveWindow);
    };
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <div
        ref={auraRef}
        style={{
          opacity: 0,
          background:
            "radial-gradient(circle, rgb(var(--accent-primary) / 0.12) 0%, rgb(var(--accent-primary) / 0.04) 38%, transparent 70%)",
        }}
        className="pointer-events-none fixed left-0 top-0 h-[380px] w-[380px] rounded-full transition-opacity duration-300 will-change-transform"
      />
      <div
        ref={ringRef}
        data-interactive="false"
        data-pressed="false"
        style={{ opacity: 0 }}
        className="pointer-events-none fixed left-0 top-0 h-7 w-7 rounded-full border border-accent/40 backdrop-blur-[1px] transition-[opacity,background-color,border-color] duration-150 will-change-transform data-[interactive=true]:border-accent/70 data-[interactive=true]:bg-accent/10"
      />
    </div>
  );
}

export interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tilt?: boolean;
}

export function SpotlightCard({
  children,
  tilt = false,
  className,
  onPointerMove,
  onPointerLeave,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      el.style.setProperty("--spot-x", `${x}px`);
      el.style.setProperty("--spot-y", `${y}px`);
      el.style.setProperty("--spot-opacity", "1");

      if (tilt && rect.width > 0 && rect.height > 0) {
        const normX = (x / rect.width - 0.5) * 2;
        const normY = (y / rect.height - 0.5) * 2;
        el.style.setProperty("--tilt-rx", `${(-normY * 2.2).toFixed(2)}deg`);
        el.style.setProperty("--tilt-ry", `${(normX * 2.2).toFixed(2)}deg`);
      }
    }
    onPointerMove?.(event);
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      el.style.setProperty("--spot-opacity", "0");
      el.style.setProperty("--tilt-rx", "0deg");
      el.style.setProperty("--tilt-ry", "0deg");
    }
    onPointerLeave?.(event);
  };

  return (
    <div
      ref={cardRef}
      data-spotlight-card=""
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        transform: tilt
          ? "perspective(1100px) rotateX(var(--tilt-rx, 0deg)) rotateY(var(--tilt-ry, 0deg))"
          : undefined,
      }}
      className={cn(
        "glass-card-interactive group relative overflow-hidden rounded-3xl hover:-translate-y-0.5",
        className,
      )}
      {...rest}
    >
      {/* Top specular crystal edge glint */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent opacity-75 dark:via-white/25"
      />
      {/* Cursor-following prismatic sheen */}
      <div
        aria-hidden="true"
        style={{
          opacity: "var(--spot-opacity, 0)",
          background:
            "radial-gradient(380px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgb(var(--accent-primary) / 0.14), transparent 70%)",
        }}
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
      />
      <div className="relative z-20 h-full">{children}</div>
    </div>
  );
}
