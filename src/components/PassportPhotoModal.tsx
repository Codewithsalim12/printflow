"use client";

import React, { useEffect, useRef, useState } from "react";
import { PDFDocument, rgb } from "pdf-lib";
import { Camera, Check, Download, Scissors, Sparkles, X } from "lucide-react";

interface PassportPhotoModalProps {
  onClose: () => void;
  onAttachFile: (pdfFile: File, recommendedPaperSize: "4x6") => void;
}

type PhotoCount = 4 | 6;
type FitMode = "CONTAIN" | "COVER";

export default function PassportPhotoModal({
  onClose,
  onAttachFile,
}: PassportPhotoModalProps) {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>("");
  const [photoCount, setPhotoCount] = useState<PhotoCount>(6);
  const [fitMode, setFitMode] = useState<FitMode>("CONTAIN");
  const [cropOffsetPct, setCropOffsetPct] = useState<number>(50);
  const [showCutLines, setShowCutLines] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [loadError, setLoadError] = useState("");

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgReady, setImgReady] = useState(false);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  const handleSelectPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    const nextUrl = URL.createObjectURL(file);
    setSourceFile(file);
    setSourceUrl(nextUrl);
    setImgReady(false);

    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setLoadError("");
      setImgReady(true);
    };
    img.onerror = () => {
      imgRef.current = null;
      setImgReady(false);
      setLoadError("Unable to decode this image. Please choose a JPG or PNG photo.");
    };
    img.src = nextUrl;
  };

  // Draw live 6x4 inch (1800x1200 px @ 300dpi equivalent) preview sheet
  const drawSheetToCanvas = (canvas: HTMLCanvasElement, width: number, height: number) => {
    const ctx = canvas.getContext("2d");
    const img = imgRef.current;
    if (!ctx) return;

    canvas.width = width;
    canvas.height = height;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    if (!img) return;

    const cols = photoCount === 6 ? 3 : 2;
    const rows = 2;
    const margin = Math.round(width * 0.045);
    const gap = Math.round(width * 0.03);

    const cellW = (width - margin * 2 - gap * (cols - 1)) / cols;
    const cellH = (height - margin * 2 - gap * (rows - 1)) / rows;

    const srcAspect = img.naturalWidth / img.naturalHeight;
    let drawW = cellW;
    let drawH = cellH;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (fitMode === "CONTAIN") {
      // Fit entire photo inside cell without cropping any edges
      if (srcAspect > cellW / cellH) {
        drawW = cellW;
        drawH = cellW / srcAspect;
      } else {
        drawH = cellH;
        drawW = cellH * srcAspect;
      }
    } else {
      // Fill 3.5:4.5 passport frame with adjustable crop position
      const targetAspect = 3.5 / 4.5;
      drawW = cellW;
      drawH = drawW / targetAspect;
      if (drawH > cellH) {
        drawH = cellH;
        drawW = drawH * targetAspect;
      }

      const ratio = Math.max(0, Math.min(100, cropOffsetPct)) / 100;
      if (srcAspect > targetAspect) {
        sw = Math.round(img.naturalHeight * targetAspect);
        sx = Math.round((img.naturalWidth - sw) * ratio);
      } else {
        sh = Math.round(img.naturalWidth / targetAspect);
        sy = Math.round((img.naturalHeight - sh) * ratio);
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = margin + c * (cellW + gap) + (cellW - drawW) / 2;
        const y = margin + r * (cellH + gap) + (cellH - drawH) / 2;

        ctx.drawImage(img, sx, sy, sw, sh, x, y, drawW, drawH);

        if (showCutLines) {
          ctx.save();
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = Math.max(1, width / 600);
          ctx.setLineDash([width / 120, width / 150]);
          ctx.strokeRect(x, y, drawW, drawH);
          ctx.restore();
        }
      }
    }
  };

  useEffect(() => {
    if (!imgReady || !previewCanvasRef.current) return;
    drawSheetToCanvas(previewCanvasRef.current, 600, 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgReady, photoCount, fitMode, cropOffsetPct, showCutLines]);

  const buildPdfFile = async (): Promise<File | null> => {
    if (!imgRef.current || !sourceFile) return null;
    const renderCanvas = document.createElement("canvas");
    // 1800 x 1200 px = 6x4 inch @ 300 DPI
    drawSheetToCanvas(renderCanvas, 1800, 1200);

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      renderCanvas.toBlob(resolve, "image/jpeg", 0.95)
    );
    if (!jpegBlob) return null;

    const jpegBytes = await jpegBlob.arrayBuffer();
    const pdfDoc = await PDFDocument.create();
    // 6x4 inches in PDF points (72 pt/in) => 432 x 288
    const page = pdfDoc.addPage([432, 288]);
    const embedded = await pdfDoc.embedJpg(jpegBytes);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: 432,
      height: 288,
    });

    // Subtle footer watermark outside photo margins
    page.drawText("PrintFlow 4x6 Passport Sheet", {
      x: 12,
      y: 6,
      size: 6,
      color: rgb(0.55, 0.55, 0.55),
    });

    const pdfBytes = await pdfDoc.save();
    return new File([new Uint8Array(pdfBytes)], `passport-4x6-${photoCount}photos.pdf`, {
      type: "application/pdf",
    });
  };

  const handleAttach = async () => {
    if (!imgReady || generating) return;
    setGenerating(true);
    try {
      const pdfFile = await buildPdfFile();
      if (!pdfFile) return;
      onAttachFile(pdfFile, "4x6");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPreview = async () => {
    if (!imgReady || generating) return;
    setGenerating(true);
    try {
      const pdfFile = await buildPdfFile();
      if (!pdfFile) return;
      const url = URL.createObjectURL(pdfFile);
      const a = document.createElement("a");
      a.href = url;
      a.download = pdfFile.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-[#ece3d2] flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#ece3d2] bg-[#fffdf8]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#fff2f5] text-[#ff2e63] flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black text-[#111114]">
                4×6 Passport Photo Sheet Maker
              </div>
              <div className="text-[10px] text-slate-500 font-medium">
                Auto-aligned 3.5×4.5 cm photos with cutting guides
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto text-xs">
          {/* Upload Photo */}
          <label className="block border-2 border-dashed border-[#ffd22e] bg-[#fff9ec] hover:bg-[#fff4d6] rounded-2xl p-4 text-center cursor-pointer transition">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleSelectPhoto}
              className="hidden"
            />
            <Sparkles className="w-5 h-5 text-[#ff2e63] mx-auto mb-1" />
            <div className="font-black text-[#111114]">
              {sourceFile ? `Selected: ${sourceFile.name}` : "Tap to Upload 1 Passport Headshot"}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              JPG, PNG, or WEBP • Full photo or 3.5×4.5 cm crop
            </div>
          </label>

          {/* Layout Controls */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPhotoCount(4)}
              className={`py-2 px-3 rounded-xl border-2 font-black text-left transition ${
                photoCount === 4
                  ? "border-[#ff2e63] bg-[#fff2f5] text-[#111114]"
                  : "border-[#ece3d2] bg-white text-slate-600"
              }`}
            >
              <div>4 Photos (2×2)</div>
              <div className="text-[10px] font-medium text-slate-500">Larger 4-up grid</div>
            </button>
            <button
              type="button"
              onClick={() => setPhotoCount(6)}
              className={`py-2 px-3 rounded-xl border-2 font-black text-left transition ${
                photoCount === 6
                  ? "border-[#ff2e63] bg-[#fff2f5] text-[#111114]"
                  : "border-[#ece3d2] bg-white text-slate-600"
              }`}
            >
              <div>6 Photos (3×2)</div>
              <div className="text-[10px] font-medium text-slate-500">Standard 4×6 sheet</div>
            </button>
          </div>

          {/* Fit Mode Controls */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFitMode("CONTAIN")}
              className={`py-2 px-3 rounded-xl border-2 font-black text-left transition ${
                fitMode === "CONTAIN"
                  ? "border-[#ff2e63] bg-[#fff2f5] text-[#111114]"
                  : "border-[#ece3d2] bg-white text-slate-600"
              }`}
            >
              <div>Full Photo (No Cut)</div>
              <div className="text-[10px] font-medium text-slate-500">Keeps 100% of image</div>
            </button>
            <button
              type="button"
              onClick={() => setFitMode("COVER")}
              className={`py-2 px-3 rounded-xl border-2 font-black text-left transition ${
                fitMode === "COVER"
                  ? "border-[#ff2e63] bg-[#fff2f5] text-[#111114]"
                  : "border-[#ece3d2] bg-white text-slate-600"
              }`}
            >
              <div>3.5×4.5 Crop (Fill)</div>
              <div className="text-[10px] font-medium text-slate-500">Standard passport frame</div>
            </button>
          </div>

          {fitMode === "COVER" && (
            <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                <span>Crop Framing Position</span>
                <span>{cropOffsetPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={cropOffsetPct}
                onChange={(e) => setCropOffsetPct(Number(e.target.value))}
                className="w-full accent-[#ff2e63]"
              />
            </div>
          )}

          <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <span className="flex items-center gap-1.5 font-bold text-slate-700">
              <Scissors className="w-3.5 h-3.5 text-[#ff2e63]" />
              Dashed Cutting Lines
            </span>
            <input
              type="checkbox"
              checked={showCutLines}
              onChange={(e) => setShowCutLines(e.target.checked)}
              className="accent-[#ff2e63]"
            />
          </label>

          {/* Live 4x6 Sheet Preview */}
          {loadError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold">
              {loadError}
            </div>
          )}
          {imgReady && (
            <div className="bg-slate-100 border border-slate-200 rounded-2xl p-2.5 text-center space-y-1.5">
              <div className="text-[10px] font-black uppercase text-slate-500">
                4×6 Inch Sheet Preview
              </div>
              <canvas
                ref={previewCanvasRef}
                className="w-full h-auto rounded-lg shadow-md border border-slate-300 bg-white"
              />
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadPreview}
              disabled={!imgReady || generating}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1.5 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={handleAttach}
              disabled={!imgReady || generating}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black flex items-center justify-center gap-1.5 shadow-md disabled:opacity-40"
            >
              <Check className="w-4 h-4" />
              <span>{generating ? "Generating PDF..." : "Attach 4×6 Sheet to Print Queue"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
