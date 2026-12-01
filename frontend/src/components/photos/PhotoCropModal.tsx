import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Crop, Loader2, Maximize2, Minimize2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PhotoCropModalProps {
  file: File | null;
  aspectRatio?: number;
  onConfirm: (croppedFile: File) => void | Promise<void>;
  onCancel: () => void;
}

/**
 * Interactive cropper modal that displays the full original image and lets the user
 * drag & resize the device-cell-ratio crop window over any part of the photo.
 */
export function PhotoCropModal({
  file,
  aspectRatio = 1,
  onConfirm,
  onCancel,
}: PhotoCropModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [displaySize, setDisplaySize] = useState<{ w: number; h: number } | null>(null);
  const [frameScale, setFrameScale] = useState(1); // 0.3 .. 1.0 of max fitting frame
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const dragStart = useRef<{ clientX: number; clientY: number; startX: number; startY: number } | null>(null);

  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setNaturalSize(null);
      setDisplaySize(null);
      setFrameScale(1);
      setPos({ x: 0, y: 0 });
      setIsApplying(false);
      return;
    }
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setFrameScale(1);
    setPos({ x: 0, y: 0 });
    setIsApplying(false);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Keep displaySize in sync if window resizes
  useEffect(() => {
    function updateDisplaySize() {
      if (!imgRef.current) return;
      const rect = imgRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDisplaySize({ w: rect.width, h: rect.height });
      }
    }
    window.addEventListener("resize", updateDisplaySize);
    return () => window.removeEventListener("resize", updateDisplaySize);
  }, []);

  const frameSize = useMemo(() => {
    if (!displaySize) return null;
    const maxW = Math.min(displaySize.w, displaySize.h * aspectRatio);
    const maxH = maxW / aspectRatio;
    return {
      w: Math.max(24, maxW * frameScale),
      h: Math.max(24, maxH * frameScale),
    };
  }, [displaySize, aspectRatio, frameScale]);

  // Center crop frame initially or clamp when frameScale / displaySize changes
  useEffect(() => {
    if (!displaySize || !frameSize) return;
    setPos((prev) => {
      const maxX = Math.max(0, displaySize.w - frameSize.w);
      const maxY = Math.max(0, displaySize.h - frameSize.h);
      return {
        x: Math.min(Math.max(0, prev.x), maxX),
        y: Math.min(Math.max(0, prev.y), maxY),
      };
    });
  }, [displaySize, frameSize]);

  if (!file || !imageUrl) return null;

  function clampPos(nextX: number, nextY: number) {
    if (!displaySize || !frameSize) return { x: 0, y: 0 };
    const maxX = Math.max(0, displaySize.w - frameSize.w);
    const maxY = Math.max(0, displaySize.h - frameSize.h);
    return {
      x: Math.min(Math.max(0, nextX), maxX),
      y: Math.min(Math.max(0, nextY), maxY),
    };
  }

  function handlePointerDown(e: React.PointerEvent) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStart.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: pos.x,
      startY: pos.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!isDragging || !dragStart.current) return;
    const dx = e.clientX - dragStart.current.clientX;
    const dy = e.clientY - dragStart.current.clientY;
    setPos(clampPos(dragStart.current.startX + dx, dragStart.current.startY + dy));
  }

  function handlePointerUp() {
    setIsDragging(false);
    dragStart.current = null;
  }

  function handleReset() {
    setFrameScale(1);
    if (displaySize) {
      const maxW = Math.min(displaySize.w, displaySize.h * aspectRatio);
      const maxH = maxW / aspectRatio;
      setPos({
        x: Math.max(0, (displaySize.w - maxW) / 2),
        y: Math.max(0, (displaySize.h - maxH) / 2),
      });
    } else {
      setPos({ x: 0, y: 0 });
    }
  }

  async function handleApplyCrop() {
    if (!file || !imageUrl || isApplying) return;
    setIsApplying(true);
    try {
      if (!naturalSize || !displaySize || !frameSize) {
        await onConfirm(file);
        return;
      }

      const img = new Image();
      img.src = imageUrl;
      await new Promise<void>((resolve, reject) => {
        if (img.complete && img.naturalWidth > 0) return resolve();
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to load image for cropping."));
      });

      const rx = naturalSize.w / displaySize.w;
      const ry = naturalSize.h / displaySize.h;
      const sx = Math.max(0, pos.x * rx);
      const sy = Math.max(0, pos.y * ry);
      const sw = Math.min(naturalSize.w - sx, frameSize.w * rx);
      const sh = Math.min(naturalSize.h - sy, frameSize.h * ry);

      const outWidth = 1080;
      const outHeight = Math.round(outWidth / aspectRatio);
      const canvas = document.createElement("canvas");
      canvas.width = outWidth;
      canvas.height = outHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        await onConfirm(file);
        return;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outWidth, outHeight);

      const mime =
        file.type === "image/png" || file.type === "image/webp" ? file.type : "image/jpeg";
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, 0.92)
      );
      if (!blob) {
        await onConfirm(file);
        return;
      }
      const croppedFile = new File([blob], file.name, { type: mime });
      await onConfirm(croppedFile);
    } catch {
      await onConfirm(file);
    } finally {
      setIsApplying(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Crop photo for date cell"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border/60 bg-card p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-teal/12 text-brand-teal">
              <Crop className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">Select Visible Area</h3>
              <p className="text-[11px] text-muted-foreground">
                Drag the frame over your photo ({aspectRatio >= 1 ? `${aspectRatio.toFixed(2)}:1` : `1:${(1 / aspectRatio).toFixed(2)}`})
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onCancel} aria-label="Cancel crop" disabled={isApplying}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Full Original Image + Draggable Crop Window */}
        <div className="flex items-center justify-center overflow-hidden rounded-xl bg-black/90 p-2">
          <div className="relative inline-block overflow-hidden select-none">
            <img
              ref={imgRef}
              src={imageUrl}
              alt="Original photo to crop"
              draggable={false}
              onLoad={(e) => {
                const target = e.currentTarget;
                const rect = target.getBoundingClientRect();
                setNaturalSize({ w: target.naturalWidth, h: target.naturalHeight });
                setDisplaySize({ w: rect.width, h: rect.height });
                const maxW = Math.min(rect.width, rect.height * aspectRatio);
                const maxH = maxW / aspectRatio;
                setPos({
                  x: Math.max(0, (rect.width - maxW) / 2),
                  y: Math.max(0, (rect.height - maxH) / 2),
                });
              }}
              className="block max-h-[45vh] max-w-full object-contain"
            />

            {frameSize && (
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  width: `${frameSize.w}px`,
                  height: `${frameSize.h}px`,
                  transform: `translate(${pos.x}px, ${pos.y}px)`,
                  boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.58)",
                }}
                className="absolute left-0 top-0 cursor-grab touch-none rounded-md border-2 border-white active:cursor-grabbing"
              >
                <div className="pointer-events-none grid h-full w-full grid-cols-3 grid-rows-3 opacity-35">
                  <div className="border-b border-r border-white" />
                  <div className="border-b border-r border-white" />
                  <div className="border-b border-white" />
                  <div className="border-b border-r border-white" />
                  <div className="border-b border-r border-white" />
                  <div className="border-b border-white" />
                  <div className="border-r border-white" />
                  <div className="border-r border-white" />
                  <div />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Crop Frame Size Slider */}
        <div className="mt-3 flex items-center gap-2">
          <Minimize2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input
            type="range"
            min={0.3}
            max={1}
            step={0.02}
            value={frameScale}
            aria-label="Crop frame size"
            onChange={(e) => setFrameScale(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-primary"
          />
          <Maximize2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="h-7 px-2 text-xs"
            title="Reset crop frame"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2 border-t border-border/50 pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isApplying}
            onClick={() => onConfirm(file)}
          >
            Use Original
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isApplying}
            onClick={handleApplyCrop}
            className="gap-1.5"
          >
            {isApplying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            {isApplying ? "Applying..." : "Apply Crop"}
          </Button>
        </div>
      </div>
    </div>
  );
}
