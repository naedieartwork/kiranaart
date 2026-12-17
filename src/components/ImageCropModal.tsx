import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Loader2,
  Maximize2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CompressedImageResult,
  PixelCropRect,
  compressImageFile,
  cropImageToFile,
  formatFileSize,
} from '../utils/imageCompression';

export type CropAspectOption = '16:9' | '1:1' | '4:3' | 'free';

interface ImageCropModalProps {
  file: File | null;
  defaultAspect?: CropAspectOption;
  title?: string;
  onCancel: () => void;
  onComplete: (result: CompressedImageResult) => void;
}

interface Size2D {
  width: number;
  height: number;
}

interface FreeBoxNormalized {
  x: number;
  y: number;
  w: number;
  h: number;
}

type DragMode =
  | { type: 'pan'; startX: number; startY: number; startPanX: number; startPanY: number }
  | { type: 'free-move'; startX: number; startY: number; startBox: FreeBoxNormalized }
  | {
      type: 'free-handle';
      handle: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      startBox: FreeBoxNormalized;
    };

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const MIN_FREE_BOX_RATIO = 0.14;

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  file,
  defaultAspect = '1:1',
  title = 'Sesuaikan & Potong Foto Produk',
  onCancel,
  onComplete,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [imageSrc, setImageSrc] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<Size2D | null>(null);
  const [stageSize, setStageSize] = useState<Size2D>({ width: 520, height: 340 });

  const [aspectOption, setAspectOption] = useState<CropAspectOption>(defaultAspect);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [freeBox, setFreeBox] = useState<FreeBoxNormalized>({
    x: 0.08,
    y: 0.08,
    w: 0.84,
    h: 0.84,
  });

  const [dragState, setDragState] = useState<DragMode | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [processError, setProcessError] = useState('');

  // Muat berkas gambar ke Object URL aman saat file berubah
  useEffect(() => {
    if (!file) {
      setImageSrc('');
      setNaturalSize(null);
      loadedImageRef.current = null;
      setLoadError('');
      setProcessError('');
      return;
    }

    setAspectOption(defaultAspect);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setFreeBox({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
    setLoadError('');
    setProcessError('');
    setNaturalSize(null);

    let cancelled = false;
    const objectUrl = URL.createObjectURL(file);
    setImageSrc(objectUrl);

    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        setLoadError('Dimensi gambar tidak terbaca. Coba pilih foto lain.');
        return;
      }
      loadedImageRef.current = img;
      setNaturalSize({ width: w, height: h });
    };
    img.onerror = () => {
      if (cancelled) return;
      setLoadError('Berkas gambar tidak dapat dibuka atau format tidak didukung.');
    };
    img.src = objectUrl;

    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [file, defaultAspect]);

  // Pantau ukuran viewport cropper secara responsif
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !file) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [file]);

  // Tutup dengan tombol Escape pada fase capture agar tidak ikut menutup panel Admin di belakangnya
  useEffect(() => {
    if (!file) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        if (!isProcessing) {
          onCancel();
        }
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [file, isProcessing, onCancel]);

  // Geometri untuk mode rasio tetap (16:9, 1:1, atau 4:3)
  const fixedGeometry = useMemo(() => {
    if (!naturalSize || aspectOption === 'free') return null;

    const pad = 24;
    const maxW = Math.max(120, stageSize.width - pad * 2);
    const maxH = Math.max(120, stageSize.height - pad * 2);
    const targetAspect =
      aspectOption === '16:9' ? 16 / 9 : aspectOption === '1:1' ? 1 : 4 / 3;

    let cropW: number;
    let cropH: number;
    if (maxW / maxH > targetAspect) {
      cropH = maxH;
      cropW = cropH * targetAspect;
    } else {
      cropW = maxW;
      cropH = cropW / targetAspect;
    }

    const baseScale = Math.max(
      cropW / naturalSize.width,
      cropH / naturalSize.height
    );
    const totalScale = baseScale * zoom;
    const scaledW = naturalSize.width * totalScale;
    const scaledH = naturalSize.height * totalScale;
    const maxPanX = Math.max(0, (scaledW - cropW) / 2);
    const maxPanY = Math.max(0, (scaledH - cropH) / 2);

    const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, pan.x));
    const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, pan.y));

    const imgLeft = stageSize.width / 2 + clampedPanX - scaledW / 2;
    const imgTop = stageSize.height / 2 + clampedPanY - scaledH / 2;
    const cropLeft = (stageSize.width - cropW) / 2;
    const cropTop = (stageSize.height - cropH) / 2;

    return {
      cropW,
      cropH,
      cropLeft,
      cropTop,
      scaledW,
      scaledH,
      imgLeft,
      imgTop,
      maxPanX,
      maxPanY,
      clampedPanX,
      clampedPanY,
      totalScale,
    };
  }, [naturalSize, aspectOption, stageSize, zoom, pan]);

  // Geometri untuk mode bebas (Bebas)
  const freeGeometry = useMemo(() => {
    if (!naturalSize || aspectOption !== 'free') return null;

    const pad = 20;
    const availW = Math.max(120, stageSize.width - pad * 2);
    const availH = Math.max(120, stageSize.height - pad * 2);
    const fitScale = Math.min(availW / naturalSize.width, availH / naturalSize.height);
    const dispW = naturalSize.width * fitScale;
    const dispH = naturalSize.height * fitScale;
    const dispLeft = (stageSize.width - dispW) / 2;
    const dispTop = (stageSize.height - dispH) / 2;

    return {
      dispW,
      dispH,
      dispLeft,
      dispTop,
      boxLeft: dispLeft + freeBox.x * dispW,
      boxTop: dispTop + freeBox.y * dispH,
      boxWidth: freeBox.w * dispW,
      boxHeight: freeBox.h * dispH,
    };
  }, [naturalSize, aspectOption, stageSize, freeBox]);

  const clampPan = useCallback(
    (nextX: number, nextY: number) => {
      if (!fixedGeometry) return { x: 0, y: 0 };
      return {
        x: Math.max(-fixedGeometry.maxPanX, Math.min(fixedGeometry.maxPanX, nextX)),
        y: Math.max(-fixedGeometry.maxPanY, Math.min(fixedGeometry.maxPanY, nextY)),
      };
    },
    [fixedGeometry]
  );

  // Tangani interaksi geser pointer (mouse & sentuh)
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (dragState.type === 'pan') {
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        setPan(clampPan(dragState.startPanX + dx, dragState.startPanY + dy));
      } else if (dragState.type === 'free-move' && freeGeometry) {
        const dxNorm = (e.clientX - dragState.startX) / freeGeometry.dispW;
        const dyNorm = (e.clientY - dragState.startY) / freeGeometry.dispH;
        const nextX = Math.max(
          0,
          Math.min(1 - dragState.startBox.w, dragState.startBox.x + dxNorm)
        );
        const nextY = Math.max(
          0,
          Math.min(1 - dragState.startBox.h, dragState.startBox.y + dyNorm)
        );
        setFreeBox((prev) => ({ ...prev, x: nextX, y: nextY }));
      } else if (dragState.type === 'free-handle' && freeGeometry) {
        const dxNorm = (e.clientX - dragState.startX) / freeGeometry.dispW;
        const dyNorm = (e.clientY - dragState.startY) / freeGeometry.dispH;
        const b = dragState.startBox;

        let left = b.x;
        let top = b.y;
        let right = b.x + b.w;
        let bottom = b.y + b.h;

        if (dragState.handle === 'nw' || dragState.handle === 'sw') {
          left = Math.max(0, Math.min(right - MIN_FREE_BOX_RATIO, b.x + dxNorm));
        }
        if (dragState.handle === 'ne' || dragState.handle === 'se') {
          right = Math.min(1, Math.max(left + MIN_FREE_BOX_RATIO, b.x + b.w + dxNorm));
        }
        if (dragState.handle === 'nw' || dragState.handle === 'ne') {
          top = Math.max(0, Math.min(bottom - MIN_FREE_BOX_RATIO, b.y + dyNorm));
        }
        if (dragState.handle === 'sw' || dragState.handle === 'se') {
          bottom = Math.min(1, Math.max(top + MIN_FREE_BOX_RATIO, b.y + b.h + dyNorm));
        }

        setFreeBox({
          x: left,
          y: top,
          w: right - left,
          h: bottom - top,
        });
      }
    };

    const handlePointerUp = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragState, clampPan, freeGeometry]);

  if (!file) return null;

  const handleSelectAspect = (next: CropAspectOption) => {
    setAspectOption(next);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setFreeBox({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
    setProcessError('');
  };

  const handleApplyCropAndCompress = async () => {
    const img = loadedImageRef.current;
    if (!img || !naturalSize) {
      setProcessError('Foto masih dimuat atau tidak valid.');
      return;
    }

    setIsProcessing(true);
    setProcessError('');

    try {
      let cropRect: PixelCropRect;

      if (aspectOption === 'free') {
        cropRect = {
          x: freeBox.x * naturalSize.width,
          y: freeBox.y * naturalSize.height,
          width: freeBox.w * naturalSize.width,
          height: freeBox.h * naturalSize.height,
        };
      } else if (fixedGeometry) {
        cropRect = {
          x: (fixedGeometry.cropLeft - fixedGeometry.imgLeft) / fixedGeometry.totalScale,
          y: (fixedGeometry.cropTop - fixedGeometry.imgTop) / fixedGeometry.totalScale,
          width: fixedGeometry.cropW / fixedGeometry.totalScale,
          height: fixedGeometry.cropH / fixedGeometry.totalScale,
        };
      } else {
        cropRect = {
          x: 0,
          y: 0,
          width: naturalSize.width,
          height: naturalSize.height,
        };
      }

      const croppedFile = await cropImageToFile(img, cropRect, file.name);
      const compressed = await compressImageFile(croppedFile, {
        maxDimension: 1080,
        quality: 0.82,
      });

      onComplete({
        ...compressed,
        originalSize: file.size,
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Terjadi kendala saat memotong dan mengoptimalkan foto.';
      setProcessError(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUseFullImage = async () => {
    setIsProcessing(true);
    setProcessError('');
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1080,
        quality: 0.82,
      });
      onComplete(compressed);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Foto tidak dapat dioptimalkan. Silakan pilih berkas lain.';
      setProcessError(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
      onClick={() => {
        if (!isProcessing) onCancel();
      }}
    >
      <div
        className="w-full sm:max-w-2xl h-full sm:h-auto sm:max-h-[92vh] bg-[#0F141F] border border-white/15 sm:rounded-2xl flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-[#0B0E14] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Crop className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="crop-modal-title"
                className="font-display text-base sm:text-lg font-semibold text-slate-50 truncate"
              >
                {title}
              </h3>
              <p className="text-[11px] text-slate-400 truncate tabular-nums">
                {file.name} · Ukuran awal {formatFileSize(file.size)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isProcessing}
            onClick={onCancel}
            aria-label="Tutup cropper"
            className="w-9 h-9 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] disabled:opacity-50 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aspect Ratio Selector Bar */}
        <div className="px-5 py-2.5 bg-[#0D111A] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-medium text-slate-300">Rasio Bingkai:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: '1:1' as const, label: '1:1 (Katalog)' },
              { id: '4:3' as const, label: '4:3' },
              { id: '16:9' as const, label: '16:9 (Banner)' },
              { id: 'free' as const, label: 'Bebas' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={isProcessing}
                onClick={() => handleSelectAspect(opt.id)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                  aspectOption === opt.id
                    ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0E14]'
                    : 'bg-[#131926] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Crop Stage */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div
            ref={stageRef}
            className="relative w-full h-[290px] sm:h-[360px] rounded-xl bg-[#070A10] border border-white/10 overflow-hidden select-none touch-none"
          >
            {loadError ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                <p className="text-sm font-medium text-rose-300 mb-2">{loadError}</p>
                <p className="text-xs text-slate-400">
                  Silakan tutup dan pilih berkas gambar JPG, PNG, atau WebP lainnya.
                </p>
              </div>
            ) : !naturalSize || !imageSrc ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8] mb-2" />
                <span className="text-xs">Memuat pratinjau foto...</span>
              </div>
            ) : aspectOption !== 'free' && fixedGeometry ? (
              <div
                onPointerDown={(e) => {
                  if (isProcessing) return;
                  e.preventDefault();
                  setDragState({
                    type: 'pan',
                    startX: e.clientX,
                    startY: e.clientY,
                    startPanX: fixedGeometry.clampedPanX,
                    startPanY: fixedGeometry.clampedPanY,
                  });
                }}
                className="relative w-full h-full cursor-grab active:cursor-grabbing"
              >
                <img
                  src={imageSrc}
                  alt="Area potong foto"
                  draggable={false}
                  style={{
                    position: 'absolute',
                    left: `${fixedGeometry.imgLeft}px`,
                    top: `${fixedGeometry.imgTop}px`,
                    width: `${fixedGeometry.scaledW}px`,
                    height: `${fixedGeometry.scaledH}px`,
                    maxWidth: 'none',
                  }}
                  className="pointer-events-none select-none"
                />

                <div
                  style={{
                    position: 'absolute',
                    left: `${fixedGeometry.cropLeft}px`,
                    top: `${fixedGeometry.cropTop}px`,
                    width: `${fixedGeometry.cropW}px`,
                    height: `${fixedGeometry.cropH}px`,
                    boxShadow: '0 0 0 9999px rgba(7, 10, 16, 0.72)',
                  }}
                  className="pointer-events-none border-2 border-[#38BDF8] rounded-sm"
                >
                  <div className="absolute inset-x-0 top-1/3 border-t border-white/20" />
                  <div className="absolute inset-x-0 top-2/3 border-t border-white/20" />
                  <div className="absolute inset-y-0 left-1/3 border-l border-white/20" />
                  <div className="absolute inset-y-0 left-2/3 border-l border-white/20" />
                </div>
              </div>
            ) : freeGeometry ? (
              <div className="relative w-full h-full">
                <img
                  src={imageSrc}
                  alt="Area potong bebas foto"
                  draggable={false}
                  style={{
                    position: 'absolute',
                    left: `${freeGeometry.dispLeft}px`,
                    top: `${freeGeometry.dispTop}px`,
                    width: `${freeGeometry.dispW}px`,
                    height: `${freeGeometry.dispH}px`,
                    maxWidth: 'none',
                  }}
                  className="pointer-events-none select-none"
                />

                <div
                  onPointerDown={(e) => {
                    if (isProcessing) return;
                    e.preventDefault();
                    setDragState({
                      type: 'free-move',
                      startX: e.clientX,
                      startY: e.clientY,
                      startBox: freeBox,
                    });
                  }}
                  style={{
                    position: 'absolute',
                    left: `${freeGeometry.boxLeft}px`,
                    top: `${freeGeometry.boxTop}px`,
                    width: `${freeGeometry.boxWidth}px`,
                    height: `${freeGeometry.boxHeight}px`,
                    boxShadow: '0 0 0 9999px rgba(7, 10, 16, 0.72)',
                  }}
                  className="cursor-move border-2 border-[#38BDF8]"
                >
                  <div className="absolute inset-x-0 top-1/3 border-t border-white/20 pointer-events-none" />
                  <div className="absolute inset-x-0 top-2/3 border-t border-white/20 pointer-events-none" />
                  <div className="absolute inset-y-0 left-1/3 border-l border-white/20 pointer-events-none" />
                  <div className="absolute inset-y-0 left-2/3 border-l border-white/20 pointer-events-none" />

                  {(
                    [
                      { id: 'nw', pos: '-top-2 -left-2 cursor-nwse-resize' },
                      { id: 'ne', pos: '-top-2 -right-2 cursor-nesw-resize' },
                      { id: 'sw', pos: '-bottom-2 -left-2 cursor-nesw-resize' },
                      { id: 'se', pos: '-bottom-2 -right-2 cursor-nwse-resize' },
                    ] as const
                  ).map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      aria-label={`Ubah ukuran sudut ${h.id}`}
                      onPointerDown={(e) => {
                        if (isProcessing) return;
                        e.stopPropagation();
                        e.preventDefault();
                        setDragState({
                          type: 'free-handle',
                          handle: h.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          startBox: freeBox,
                        });
                      }}
                      className={`absolute ${h.pos} w-4 h-4 rounded-full bg-[#D4AF37] border-2 border-[#0B0E14] shadow`}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {isProcessing && (
              <div className="absolute inset-0 bg-[#0B0E14]/80 backdrop-blur-xs flex flex-col items-center justify-center gap-2 z-10">
                <Loader2 className="w-7 h-7 text-[#38BDF8] animate-spin" />
                <span className="text-xs sm:text-sm font-semibold text-slate-100">
                  Memotong &amp; mengoptimalkan ukuran foto...
                </span>
              </div>
            )}
          </div>

          {!loadError && naturalSize && (
            <div className="p-3.5 rounded-xl bg-[#0B0E14]/80 border border-white/[0.08] space-y-3">
              {aspectOption !== 'free' ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <Move className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <span>Geser foto untuk mengatur posisi dalam bingkai</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isProcessing || zoom <= MIN_ZOOM}
                      onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - 0.2).toFixed(2))))}
                      aria-label="Perkecil gambar"
                      className="w-9 h-9 rounded-lg bg-[#161D2B] hover:bg-[#202A3F] disabled:opacity-40 border border-white/10 text-slate-200 flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <input
                      type="range"
                      min={MIN_ZOOM}
                      max={MAX_ZOOM}
                      step={0.05}
                      value={zoom}
                      disabled={isProcessing}
                      onChange={(e) => setZoom(parseFloat(e.target.value))}
                      aria-label="Tingkat perbesaran gambar"
                      className="w-32 sm:w-40 accent-[#38BDF8]"
                    />

                    <button
                      type="button"
                      disabled={isProcessing || zoom >= MAX_ZOOM}
                      onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + 0.2).toFixed(2))))}
                      aria-label="Perbesar gambar"
                      className="w-9 h-9 rounded-lg bg-[#161D2B] hover:bg-[#202A3F] disabled:opacity-40 border border-white/10 text-slate-200 flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => {
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      title="Reset posisi & zoom"
                      className="h-9 px-2.5 rounded-lg bg-[#161D2B] hover:bg-[#202A3F] border border-white/10 text-xs text-slate-300 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Reset</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <Move className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <span>Geser kotak atau tarik 4 titik sudut emas untuk memotong</span>
                  </div>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => setFreeBox({ x: 0, y: 0, w: 1, h: 1 })}
                    className="h-8 px-3 rounded-lg bg-[#161D2B] hover:bg-[#202A3F] border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Pilih Area Penuh</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {processError && (
            <p className="text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              {processError}
            </p>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="px-5 py-3.5 bg-[#0B0E14] border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isProcessing}
            onClick={onCancel}
            className="h-10 px-4 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] disabled:opacity-50 text-xs sm:text-sm font-medium text-slate-300 transition-colors"
          >
            Batal
          </button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              disabled={isProcessing || Boolean(loadError)}
              onClick={handleUseFullImage}
              className="h-10 px-4 rounded-lg bg-[#151E2E] hover:bg-[#1D293E] disabled:opacity-50 border border-[#38BDF8]/35 text-xs sm:text-sm font-semibold text-[#38BDF8] transition-colors whitespace-nowrap"
            >
              Gunakan Gambar Penuh
            </button>

            <button
              type="button"
              disabled={isProcessing || Boolean(loadError) || !naturalSize}
              onClick={handleApplyCropAndCompress}
              className="h-10 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-50 text-[#0B0E14] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              <span>Terapkan &amp; Optimalkan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
