"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCw, Sun, Contrast, Sparkles, Check, X, Crop } from "lucide-react";

type AspectPreset = "ORIGINAL" | "A4" | "SQUARE" | "PASSPORT" | "ID_CARD";

const ASPECT_PRESETS: { id: AspectPreset; label: string; ratio: number | null }[] = [
  { id: "ORIGINAL", label: "Original", ratio: null },
  { id: "A4", label: "A4", ratio: 1 / 1.4142 },
  { id: "SQUARE", label: "1:1", ratio: 1 },
  { id: "PASSPORT", label: "3.5×4.5", ratio: 3.5 / 4.5 },
  { id: "ID_CARD", label: "ID Card", ratio: 85.6 / 54 },
];

interface ImageEditorModalProps {
  file: File;
  imageUrl: string;
  onCancel: () => void;
  onSave: (editedFile: File) => void;
}

export default function ImageEditorModal({
  file,
  imageUrl,
  onCancel,
  onSave,
}: ImageEditorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [aspect, setAspect] = useState<AspectPreset>("ORIGINAL");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [bwEnhance, setBwEnhance] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!active) return;
      imgRef.current = img;
      setLoadError("");
      setLoaded(true);
    };
    img.onerror = () => {
      if (!active) return;
      setLoadError("Unable to load this image in the browser editor.");
    };
    img.src = imageUrl;
    return () => {
      active = false;
    };
  }, [imageUrl]);

  const renderToCanvas = (
    targetCanvas: HTMLCanvasElement,
    maxDimension: number
  ) => {
    const img = imgRef.current;
    if (!img) return;

    const isQuarterTurn = rotation === 90 || rotation === 270;
    const rotatedW = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
    const rotatedH = isQuarterTurn ? img.naturalWidth : img.naturalHeight;

    const selectedPreset = ASPECT_PRESETS.find((p) => p.id === aspect);
    let cropW = rotatedW;
    let cropH = rotatedH;

    if (selectedPreset?.ratio) {
      const targetRatio = selectedPreset.ratio;
      const currentRatio = rotatedW / rotatedH;
      if (currentRatio > targetRatio) {
        cropW = Math.round(rotatedH * targetRatio);
      } else {
        cropH = Math.round(rotatedW / targetRatio);
      }
    }

    const scale = Math.min(1, maxDimension / Math.max(cropW, cropH));
    const outW = Math.max(1, Math.round(cropW * scale));
    const outH = Math.max(1, Math.round(cropH * scale));

    targetCanvas.width = outW;
    targetCanvas.height = outH;

    const ctx = targetCanvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outW, outH);

    ctx.save();
    const filterParts = [
      `brightness(${brightness}%)`,
      `contrast(${bwEnhance ? Math.max(contrast, 125) : contrast}%)`,
    ];
    if (bwEnhance) {
      filterParts.push("grayscale(100%)");
    }
    ctx.filter = filterParts.join(" ");

    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();
  };

  useEffect(() => {
    if (!loaded || !canvasRef.current) return;
    renderToCanvas(canvasRef.current, 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, rotation, aspect, brightness, contrast, bwEnhance]);

  const handleSave = async () => {
    if (!imgRef.current || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const exportCanvas = document.createElement("canvas");
      renderToCanvas(exportCanvas, 2400);
      const mimeType = file.type === "image/png" ? "image/png" : "image/jpeg";
      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob(resolve, mimeType, 0.92)
      );
      if (!blob) {
        setSaveError("Could not export edited image. Please try again.");
        return;
      }

      const baseName = file.name.replace(/\.[^.]+$/, "");
      const ext = mimeType === "image/png" ? "png" : "jpg";
      const editedFile = new File([blob], `${baseName}-edited.${ext}`, {
        type: mimeType,
      });
      onSave(editedFile);
    } catch {
      setSaveError("Failed to save edited image. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onCancel}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-[#ece3d2] flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#ece3d2] bg-[#fffdf8]">
          <div>
            <div className="text-xs font-black text-[#111114]">Photo &amp; ID Card Editor</div>
            <div className="text-[10px] text-slate-500 font-medium truncate max-w-[230px]">
              {file.name}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Canvas Preview */}
        <div className="bg-slate-900/95 p-3 flex items-center justify-center min-h-[220px] max-h-[42vh] overflow-hidden">
          {loadError ? (
            <div className="text-xs font-bold text-red-300 text-center px-4">{loadError}</div>
          ) : loaded ? (
            <canvas
              ref={canvasRef}
              className="max-h-[38vh] max-w-full rounded-lg shadow-lg bg-white object-contain"
            />
          ) : (
            <div className="text-xs font-bold text-slate-300">Loading image editor...</div>
          )}
        </div>

        {/* Controls */}
        <div className="p-4 space-y-3.5 overflow-y-auto text-xs">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRotation((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270)}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-[#111114] flex items-center gap-1.5"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#ff2e63]" />
              <span>Rotate 90° ({rotation}°)</span>
            </button>

            <button
              type="button"
              onClick={() => setBwEnhance((v) => !v)}
              className={`px-3 py-2 rounded-xl border font-bold flex items-center gap-1.5 transition ${
                bwEnhance
                  ? "bg-[#17171b] text-white border-[#17171b]"
                  : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#ffd22e]" />
              <span>Doc Scan Enhance</span>
            </button>
          </div>

          {/* Crop Ratio */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-700 mb-1.5">
              <Crop className="w-3.5 h-3.5 text-[#ff2e63]" />
              <span>Crop Aspect Ratio</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {ASPECT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setAspect(preset.id)}
                  className={`py-1.5 rounded-lg text-[10px] font-black border transition ${
                    aspect === preset.id
                      ? "border-[#ff2e63] bg-[#fff2f5] text-[#ff2e63]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Brightness & Contrast */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
                <span className="flex items-center gap-1">
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  Brightness
                </span>
                <span>{brightness}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={150}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full accent-[#ff2e63]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
                <span className="flex items-center gap-1">
                  <Contrast className="w-3.5 h-3.5 text-slate-600" />
                  Contrast
                </span>
                <span>{contrast}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={150}
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="w-full accent-[#ff2e63]"
              />
            </div>
          </div>

          {saveError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold">
              {saveError}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setRotation(0);
                setAspect("ORIGINAL");
                setBrightness(100);
                setContrast(100);
                setBwEnhance(false);
              }}
              className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!loaded || saving}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? "Applying..." : "Save & Use Photo"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
