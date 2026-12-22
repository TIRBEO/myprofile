"use client";
import { RotateCcw, RotateCw } from '@tirbeo/design-tokens';

import { useEffect, useRef, useState } from "react";
import { Button, IconButton, Sheet, SheetActions } from "@/components/ig-ui";
import { trackError, trackEvent } from "@/lib/telemetry";

/* ═══════════════════════════════════════════════════════════════════
   The banner you pick

   The same adjust step as the avatar editor, cut for a wide plate:
   drag to move, slide to zoom, turn to straighten, and the picture
   comes out a 16:5 JPEG so it fills the banner with no empty edges.
   ═══════════════════════════════════════════════════════════════════ */

const OUT_W = 1600;
const OUT_H = 500;

export function BannerEditor({
  src,
  onCancel,
  onApply,
}: {
  /** A data URL of the file the reader just picked. */
  src: string;
  onCancel: () => void;
  onApply: (dataUrl: string) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);

  // Keep the picture covering the wide frame — no empty corners ever.
  function coverBox(z: number, r: number) {
    const frame = frameRef.current;
    if (!frame) return null;
    const fw = frame.clientWidth;
    const fh = frame.clientHeight;
    if (!fw || !fh) return null;
    let W = fw * z;
    let H = fh * z;
    if (r % 180 !== 0) [W, H] = [H, W];
    return { fw, fh, W, H };
  }

  function clamp(p: { x: number; y: number }, z = zoom, r = rot) {
    const box = coverBox(z, r);
    if (!box) return { x: 0, y: 0 };
    const mx = Math.max(0, (box.W - box.fw) / 2);
    const my = Math.max(0, (box.H - box.fh) / 2);
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
  }

  useEffect(() => {
    // A rotate swaps the cover box — zoom in enough to re-cover, then re-clamp.
    setZoom((z) => {
      const box = coverBox(z, rot);
      if (!box) return z;
      const need = Math.max(box.fw / box.W, box.fh / box.H, 1);
      return Math.min(4, z * need);
    });
    setPan((p) => clamp(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rot]);

  useEffect(() => {
    setPan((p) => clamp(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, ox: pan.x, oy: pan.y };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    setPan(
      clamp({
        x: drag.current.ox + (e.clientX - drag.current.px),
        y: drag.current.oy + (e.clientY - drag.current.py),
      }),
    );
  }
  function onPointerUp() {
    drag.current = null;
  }

  function apply() {
    const frame = frameRef.current;
    const img = new window.Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = OUT_W;
      c.height = OUT_H;
      const ctx = c.getContext("2d");
      if (!ctx || !frame) {
        trackError("banner-editor.canvas", new Error("2d context or frame unavailable"));
        onCancel();
        return;
      }
      const fw = frame.clientWidth || OUT_W;
      const fh = frame.clientHeight || OUT_H;
      const kx = OUT_W / fw;
      const ky = OUT_H / fh;
      const k = Math.max(kx, ky);
      const base = Math.max(fw / img.naturalWidth, fh / img.naturalHeight);
      const s = base * zoom * k;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, OUT_W, OUT_H);
      ctx.clip();
      ctx.translate(OUT_W / 2 + pan.x * kx, OUT_H / 2 + pan.y * ky);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.drawImage(
        img,
        (-img.naturalWidth * s) / 2,
        (-img.naturalHeight * s) / 2,
        img.naturalWidth * s,
        img.naturalHeight * s,
      );
      ctx.restore();
      trackEvent("settings.banner_cropped", {
        detail: "jpeg",
        metadata: { width: OUT_W, height: OUT_H, zoom: Number(zoom.toFixed(2)), rotated: rot !== 0 },
      });
      onApply(c.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => {
      trackError("banner-editor.image", new Error("banner image failed to decode"));
      onCancel();
    };
    img.src = src;
  }

  return (
    <Sheet
      title="Adjust your banner"
      description="Drag to move · slide to zoom · turn to straighten."
      onClose={onCancel}
      width="lg"
      footer={
        <SheetActions
          cancelLabel="Cancel"
          onCancel={onCancel}
          confirmLabel="Use this banner"
          onConfirm={apply}
        />
      }
    >
      <div className="-mx-4 px-4 pt-1 pb-5 sm:-mx-5 sm:px-5">
        <div
          ref={frameRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="relative mx-auto aspect-[16/5] w-full touch-none overflow-hidden rounded-xl border border-border bg-surface-2 select-none"
          style={{ cursor: drag.current ? "grabbing" : "grab" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 size-full object-cover"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rot}deg)` }}
          />
        </div>

        <div className="mt-5 flex items-center gap-3">
          <span className="tb-label mb-0">Zoom</span>
          <input
            type="range"
            aria-label="Zoom"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="h-7 flex-1 cursor-pointer appearance-none accent-accent"
          />
        </div>

        <div className="mt-4 flex items-center gap-2">
          <IconButton
            label="Rotate left"
            onClick={() => setRot((r) => (r + 270) % 360)}
            className="bg-surface-2 hover:bg-surface-3"
            icon={<RotateCcw className="size-[18px]" />}
          />
          <IconButton
            label="Rotate right"
            onClick={() => setRot((r) => (r + 90) % 360)}
            className="bg-surface-2 hover:bg-surface-3"
            icon={<RotateCw className="size-[18px]" />}
          />
          <Button
            variant="secondary"
            size="sm"
            className="ml-auto"
            onClick={() => {
              setZoom(1);
              setRot(0);
              setPan({ x: 0, y: 0 });
            }}
          >
            Reset
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
