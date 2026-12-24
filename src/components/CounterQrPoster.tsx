"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Copy,
  Download,
  MapPin,
  Printer,
  RefreshCw,
  Smartphone,
  UploadCloud,
} from "lucide-react";

interface CounterQrPosterProps {
  shopName: string;
  shopSlug: string;
  portalUrl: string;
  qrRetryKey: number;
  qrLoading: boolean;
  qrError: boolean;
  onQrLoad: () => void;
  onQrError: () => void;
  onQrRetry: () => void;
  onCopyLink: () => void;
  copiedLink: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [number, number, number, number]
) {
  const [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function drawPrinterVector(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;

  // Top paper tray
  drawRoundedRect(ctx, -28, -42, 56, 20, 4);
  ctx.fill();

  // Main printer body
  drawRoundedRect(ctx, -46, -24, 92, 42, 10);
  ctx.fill();

  // White paper slot & sheet sticking out bottom
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, -26, 2, 52, 32, 4);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Lines on paper
  ctx.fillStyle = color;
  ctx.fillRect(-16, 12, 32, 4);
  ctx.fillRect(-16, 21, 22, 4);
  ctx.restore();
}

function drawSparkRays(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flipX: boolean,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.lineCap = "round";

  const rays = [
    [-38, -28, -14, -10],
    [-46, 0, -14, 2],
    [-34, 28, -12, 14],
  ];
  for (const [x1, y1, x2, y2] of rays) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

async function generateA4PosterDataUrl(shopName: string, shopSlug: string): Promise<string> {
  const W = 2480;
  const H = 3508;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  // 1. Deep charcoal ink outer border (#111114) matching PrintFlow brand
  ctx.fillStyle = "#111114";
  ctx.fillRect(0, 0, W, H);

  // 2. Warm cream rounded inner canvas (#FFFDF8)
  const pad = 42;
  const footerTop = 3150;
  ctx.fillStyle = "#FFFDF8";
  drawRoundedRect(ctx, pad, pad, W - pad * 2, footerTop - pad, [54, 54, 0, 0]);
  ctx.fill();

  // 3. Header wordmark: "PrintFlow" + coral printer icon + burst rays
  const fontStack = "'Segoe UI Black', 'Arial Black', 'Segoe UI', Arial, 'Nirmala UI', sans-serif";
  const bodyFont = "'Segoe UI', Arial, 'Nirmala UI', sans-serif";

  drawSparkRays(ctx, 250, 210, false, "#FF2E63");
  drawSparkRays(ctx, W - 250, 210, true, "#FF2E63");
  drawPrinterVector(ctx, 1790, 148, 1.55, "#FF2E63");

  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.save();
  ctx.shadowColor = "rgba(17, 17, 20, 0.12)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  ctx.font = `900 215px ${fontStack}`;
  const part1 = "ScanAur";
  const part2 = "Print";
  const part1W = ctx.measureText(part1).width;
  const part2W = ctx.measureText(part2).width;
  const totalWidth = part1W + part2W;
  const startX = (W - totalWidth) / 2;

  ctx.textAlign = "left";
  ctx.fillStyle = "#111114";
  ctx.fillText(part1, startX, 345);
  ctx.fillStyle = "#FF2E63";
  ctx.fillText(part2, startX + part1W, 345);
  ctx.restore();

  // 4. Trapezoidal coral-pink gradient action ribbon
  const ribbonGrad = ctx.createLinearGradient(105, 560, W - 105, 695);
  ribbonGrad.addColorStop(0, "#FF2E63");
  ribbonGrad.addColorStop(1, "#FF5722");
  ctx.fillStyle = ribbonGrad;
  ctx.beginPath();
  ctx.moveTo(150, 560);
  ctx.lineTo(W - 150, 560);
  ctx.lineTo(W - 105, 695);
  ctx.lineTo(105, 695);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const ribbonItems = ["SCAN", "UPLOAD", "PAY", "PRINT"];
  ctx.font = `900 84px ${fontStack}`;
  const dotRadius = 15;
  const gap = 82;
  const itemWidths = ribbonItems.map((t) => ctx.measureText(t).width);
  const ribbonTotal =
    itemWidths.reduce((a, b) => a + b, 0) + gap * (ribbonItems.length - 1);
  let rx = (W - ribbonTotal) / 2;
  const ry = 630;
  ribbonItems.forEach((word, idx) => {
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.fillText(word, rx, ry);
    rx += itemWidths[idx];
    if (idx < ribbonItems.length - 1) {
      ctx.fillStyle = "#FFD22E";
      ctx.beginPath();
      ctx.arc(rx + gap / 2, ry, dotRadius, 0, Math.PI * 2);
      ctx.fill();
      rx += gap;
    }
  });

  // 5. Center QR Frame (#111114 border + bottom triangle pointer)
  const qrBoxSize = 930;
  const qrBoxX = (W - qrBoxSize) / 2;
  const qrBoxY = 825;

  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#111114";
  ctx.lineWidth = 22;
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 46);
  ctx.fill();
  ctx.stroke();

  // Bottom pointer triangle
  ctx.fillStyle = "#111114";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 58, qrBoxY + qrBoxSize + 8);
  ctx.lineTo(W / 2 + 58, qrBoxY + qrBoxSize + 8);
  ctx.lineTo(W / 2, qrBoxY + qrBoxSize + 92);
  ctx.closePath();
  ctx.fill();

  // Load & draw QR PNG cleanly
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load QR image"));
    img.src = `/api/qr/${encodeURIComponent(shopSlug)}?format=png`;
  });
  const qrInnerPad = 42;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    qrImg,
    qrBoxX + qrInnerPad,
    qrBoxY + qrInnerPad,
    qrBoxSize - qrInnerPad * 2,
    qrBoxSize - qrInnerPad * 2
  );
  ctx.restore();

  // 6. Step 1 Card (Left: 1. SCAN)
  const sideCardW = 450;
  const sideCardH = 610;
  const leftX = 155;
  const sideY = 985;

  ctx.fillStyle = "#FFF9EC";
  ctx.strokeStyle = "#ECE3D2";
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, leftX, sideY, sideCardW, sideCardH, 36);
  ctx.fill();
  ctx.stroke();

  // Circle badge 1
  ctx.fillStyle = "#FF2E63";
  ctx.beginPath();
  ctx.arc(leftX + sideCardW / 2, sideY + 145, 92, 0, Math.PI * 2);
  ctx.fill();
  // Phone + QR glyph inside badge 1
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, leftX + sideCardW / 2 - 34, sideY + 88, 68, 114, 14);
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(leftX + sideCardW / 2 - 18, sideY + 122, 14, 14);
  ctx.fillRect(leftX + sideCardW / 2 + 4, sideY + 122, 14, 14);
  ctx.fillRect(leftX + sideCardW / 2 - 18, sideY + 144, 14, 14);
  ctx.fillRect(leftX + sideCardW / 2 + 4, sideY + 144, 14, 14);

  ctx.textAlign = "center";
  ctx.fillStyle = "#FF2E63";
  ctx.font = `900 66px ${fontStack}`;
  ctx.fillText("1. SCAN", leftX + sideCardW / 2, sideY + 325);
  ctx.fillStyle = "#111114";
  ctx.font = `700 46px ${bodyFont}`;
  ctx.fillText("QR Code", leftX + sideCardW / 2, sideY + 420);
  ctx.fillText("Scan Karein", leftX + sideCardW / 2, sideY + 485);

  // Arrow 1 -> QR
  ctx.fillStyle = "#FF2E63";
  ctx.beginPath();
  ctx.moveTo(645, 1272);
  ctx.lineTo(708, 1272);
  ctx.lineTo(708, 1244);
  ctx.lineTo(754, 1290);
  ctx.lineTo(708, 1336);
  ctx.lineTo(708, 1308);
  ctx.lineTo(645, 1308);
  ctx.closePath();
  ctx.fill();

  // 7. Step 3 Card (Right: 3. PRINT)
  const rightX = W - 155 - sideCardW;
  ctx.fillStyle = "#FFF9EC";
  ctx.strokeStyle = "#ECE3D2";
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, rightX, sideY, sideCardW, sideCardH, 36);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FF2E63";
  ctx.beginPath();
  ctx.arc(rightX + sideCardW / 2, sideY + 145, 92, 0, Math.PI * 2);
  ctx.fill();
  drawPrinterVector(ctx, rightX + sideCardW / 2, sideY + 148, 1.05, "#FFFFFF");

  ctx.textAlign = "center";
  ctx.fillStyle = "#FF2E63";
  ctx.font = `900 66px ${fontStack}`;
  ctx.fillText("3. PRINT", rightX + sideCardW / 2, sideY + 325);
  ctx.fillStyle = "#111114";
  ctx.font = `700 46px ${bodyFont}`;
  ctx.fillText("Automatic", rightX + sideCardW / 2, sideY + 420);
  ctx.fillText("Print Hoga", rightX + sideCardW / 2, sideY + 485);

  // Arrow QR -> 3
  ctx.fillStyle = "#FF2E63";
  ctx.beginPath();
  ctx.moveTo(1726, 1272);
  ctx.lineTo(1789, 1272);
  ctx.lineTo(1789, 1244);
  ctx.lineTo(1835, 1290);
  ctx.lineTo(1789, 1336);
  ctx.lineTo(1789, 1308);
  ctx.lineTo(1726, 1308);
  ctx.closePath();
  ctx.fill();

  // 8. Step 2 Card (Bottom: 2. UPLOAD & PAY)
  const midCardW = 1280;
  const midCardH = 345;
  const midCardX = (W - midCardW) / 2;
  const midCardY = 1915;

  ctx.fillStyle = "#FFF9EC";
  ctx.strokeStyle = "#ECE3D2";
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, midCardX, midCardY, midCardW, midCardH, 40);
  ctx.fill();
  ctx.stroke();

  // Circle badge 2
  const b2x = midCardX + 165;
  const b2y = midCardY + midCardH / 2;
  ctx.fillStyle = "#FF2E63";
  ctx.beginPath();
  ctx.arc(b2x, b2y, 102, 0, Math.PI * 2);
  ctx.fill();

  // Upload cloud + arrow
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(b2x - 24, b2y + 10, 28, 0, Math.PI * 2);
  ctx.arc(b2x + 4, b2y - 12, 34, 0, Math.PI * 2);
  ctx.arc(b2x + 30, b2y + 12, 26, 0, Math.PI * 2);
  ctx.fillRect(b2x - 26, b2y + 10, 56, 28);
  ctx.fill();
  ctx.fillStyle = "#FF2E63";
  ctx.beginPath();
  ctx.moveTo(b2x, b2y - 14);
  ctx.lineTo(b2x - 22, b2y + 12);
  ctx.lineTo(b2x - 8, b2y + 12);
  ctx.lineTo(b2x - 8, b2y + 38);
  ctx.lineTo(b2x + 8, b2y + 38);
  ctx.lineTo(b2x + 8, b2y + 12);
  ctx.lineTo(b2x + 22, b2y + 12);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = "#FF2E63";
  ctx.font = `900 78px ${fontStack}`;
  ctx.fillText("2. UPLOAD & PAY", midCardX + 320, midCardY + 108);
  ctx.fillStyle = "#111114";
  ctx.font = `700 50px ${bodyFont}`;
  ctx.fillText("Apni File Upload Karein", midCardX + 320, midCardY + 195);
  ctx.fillText("Aur Payment Karein", midCardX + 320, midCardY + 262);

  // 9. Gold-Yellow Highlight Brush Strip: "AUTOMATIC PRINT"
  const stripX = 330;
  const stripY = 2425;
  const stripW = W - 660;
  const stripH = 265;

  drawSparkRays(ctx, stripX - 55, stripY + stripH / 2, false, "#111114");
  drawSparkRays(ctx, stripX + stripW + 55, stripY + stripH / 2, true, "#111114");

  ctx.fillStyle = "#FFD22E";
  drawRoundedRect(ctx, stripX, stripY, stripW, stripH, 28);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(stripX - 28, stripY + 35);
  ctx.lineTo(stripX + 18, stripY + 15);
  ctx.lineTo(stripX + 18, stripY + stripH - 15);
  ctx.lineTo(stripX - 24, stripY + stripH - 35);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(stripX + stripW + 28, stripY + 35);
  ctx.lineTo(stripX + stripW - 18, stripY + 15);
  ctx.lineTo(stripX + stripW - 18, stripY + stripH - 15);
  ctx.lineTo(stripX + stripW + 24, stripY + stripH - 35);
  ctx.closePath();
  ctx.fill();

  drawPrinterVector(ctx, stripX + 175, stripY + stripH / 2, 1.55, "#111114");
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#111114";
  ctx.font = `900 132px ${fontStack}`;
  ctx.fillText("AUTOMATIC PRINT", stripX + 295, stripY + stripH / 2 + 6);

  // 10. Payment Options Line
  ctx.textAlign = "center";
  ctx.fillStyle = "#111114";
  ctx.font = `800 66px ${bodyFont}`;
  ctx.fillText("Pay Online Or Pay Cash Option Available", W / 2, 2880);

  // 11. Full-Width Bottom Ink Footer (#111114)
  ctx.fillStyle = "#111114";
  ctx.fillRect(0, footerTop, W, H - footerTop);

  // Gold Map Pin Icon (#FFD22E)
  const pinX = 290;
  const pinY = 3305;
  ctx.fillStyle = "#FFD22E";
  ctx.beginPath();
  ctx.arc(pinX, pinY - 22, 58, Math.PI, 0, false);
  ctx.lineTo(pinX, pinY + 86);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#111114";
  ctx.beginPath();
  ctx.arc(pinX, pinY - 22, 24, 0, Math.PI * 2);
  ctx.fill();

  // "AVAILABLE ONLY AT" label
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 54px ${bodyFont}`;
  ctx.fillText("AVAILABLE ONLY AT", 440, 3205);

  // Dynamic Shop Name (#FFD22E) auto-scaled to fit
  const cleanShop = (shopName || "ScanAurPrint Shop")
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
    .trim();
  const maxNameWidth = W - 520;
  let fontSize = 118;
  ctx.font = `900 ${fontSize}px ${fontStack}`;
  while (ctx.measureText(cleanShop).width > maxNameWidth && fontSize > 48) {
    fontSize -= 4;
    ctx.font = `900 ${fontSize}px ${fontStack}`;
  }
  ctx.fillStyle = "#FFD22E";
  ctx.fillText(cleanShop, 440, 3282, maxNameWidth);

  return canvas.toDataURL("image/png");
}

export default function CounterQrPoster({
  shopName,
  shopSlug,
  portalUrl,
  qrRetryKey,
  qrLoading,
  qrError,
  onQrLoad,
  onQrError,
  onQrRetry,
  onCopyLink,
  copiedLink,
}: CounterQrPosterProps) {
  const [posterBusy, setPosterBusy] = useState(false);

  const handleDownloadPoster = async () => {
    setPosterBusy(true);
    try {
      const dataUrl = await generateA4PosterDataUrl(shopName, shopSlug);
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `ScanAurPrint-Poster-${shopSlug}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error("Failed to generate A4 poster:", err);
    } finally {
      setPosterBusy(false);
    }
  };

  const handlePrintPoster = async () => {
    setPosterBusy(true);
    try {
      const dataUrl = await generateA4PosterDataUrl(shopName, shopSlug);
      const printWin = window.open("", "_blank", "width=900,height=1100");
      if (printWin) {
        printWin.document.write(`<!DOCTYPE html>
<html>
  <head>
    <title>ScanAurPrint Counter Poster — ${shopName}</title>
    <style>
      @page { size: A4 portrait; margin: 0; }
      html, body { margin: 0; padding: 0; background: #fff; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
      img { width: 100%; max-width: 210mm; height: auto; display: block; }
    </style>
  </head>
  <body>
    <img src="${dataUrl}" alt="PrintFlow Counter Poster" onload="setTimeout(() => { window.print(); }, 150);" />
  </body>
</html>`);
        printWin.document.close();
      } else {
        window.print();
      }
    } catch {
      window.print();
    } finally {
      setPosterBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Live A4 Counter Poster Preview */}
      <div className="bg-[#111114] p-2 sm:p-3 rounded-2xl shadow-xl overflow-hidden max-w-md mx-auto w-full">
        <div className="bg-[#fffdf8] rounded-t-2xl px-2 min-[380px]:px-3 pt-3.5 pb-3.5 text-center space-y-2.5 sm:space-y-3">
          {/* Header Lockup */}
          <div className="relative flex items-center justify-center pt-1.5">
            <span className="text-[11px] font-black text-[#ff2e63] tracking-widest uppercase absolute -top-0.5 right-4 sm:right-6 flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-xl min-[360px]:text-2xl sm:text-3xl font-black tracking-tight leading-none drop-shadow-sm">
              <span className="text-[#111114]">ScanAur</span>
              <span className="text-[#ff2e63]">Print</span>
            </h3>
          </div>

          {/* Coral-Pink Ribbon */}
          <div
            className="mx-auto max-w-[96%] bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-[9px] min-[360px]:text-[10px] sm:text-xs tracking-wider py-1.5 px-2.5 flex items-center justify-center gap-1.5 sm:gap-2 shadow-sm whitespace-nowrap"
            style={{ clipPath: "polygon(3% 0%, 97% 0%, 100% 100%, 0% 100%)" }}
          >
            <span>SCAN</span>
            <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-[#ffd22e] shrink-0" />
            <span>UPLOAD</span>
            <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-[#ffd22e] shrink-0" />
            <span>PAY</span>
            <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-[#ffd22e] shrink-0" />
            <span>PRINT</span>
          </div>

          {/* Center 3-Step Flow + QR Frame */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 min-[380px]:gap-1.5 sm:gap-2 pt-1">
            {/* Step 1: SCAN */}
            <div className="min-w-0 bg-[#fff9ec] border border-[#ece3d2] sm:border-2 rounded-xl p-1.5 sm:p-2 text-center space-y-1 shadow-xs">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#ff2e63] text-white flex items-center justify-center mx-auto">
                <Smartphone className="w-3 h-3 sm:w-4 sm:h-4" />
              </div>
              <div className="text-[9px] min-[360px]:text-[10px] sm:text-[11px] font-black text-[#ff2e63] leading-tight">
                1. SCAN
              </div>
              <div className="text-[8px] min-[360px]:text-[9px] sm:text-[10px] font-semibold text-[#111114] leading-tight">
                QR Code
                <br />
                Scan Karein
              </div>
            </div>

            {/* Center QR Box */}
            <div className="relative flex flex-col items-center shrink-0">
              <div className="bg-white border-2 sm:border-[3px] border-[#111114] rounded-xl sm:rounded-2xl p-1.5 sm:p-2 shadow-sm">
                {qrError ? (
                  <div className="w-20 h-20 min-[360px]:w-24 min-[360px]:h-24 min-[400px]:w-28 min-[400px]:h-28 sm:w-36 sm:h-36 flex flex-col items-center justify-center gap-1 text-[10px] text-red-600 font-bold">
                    <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span>Failed to load QR</span>
                    <button
                      type="button"
                      onClick={onQrRetry}
                      className="px-2 py-0.5 rounded-lg bg-slate-900 text-white text-[10px]"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <div className="relative w-20 h-20 min-[360px]:w-24 min-[360px]:h-24 min-[400px]:w-28 min-[400px]:h-28 sm:w-36 sm:h-36 flex items-center justify-center">
                    {qrLoading && (
                      <RefreshCw className="w-5 h-5 text-[#ff2e63] animate-spin absolute" />
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      key={`${shopSlug}_${qrRetryKey}`}
                      src={`/api/qr/${encodeURIComponent(shopSlug)}?v=${qrRetryKey}`}
                      alt="Counter Print QR"
                      onLoad={onQrLoad}
                      onError={onQrError}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
              </div>
              {/* Downward pointer triangle */}
              <div className="w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-t-[9px] border-t-[#111114]" />
            </div>

            {/* Step 3: PRINT */}
            <div className="min-w-0 bg-[#fff9ec] border border-[#ece3d2] sm:border-2 rounded-xl p-1.5 sm:p-2 text-center space-y-1 shadow-xs">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#ff2e63] text-white flex items-center justify-center mx-auto">
                <Printer className="w-3 h-3 sm:w-4 sm:h-4" />
              </div>
              <div className="text-[9px] min-[360px]:text-[10px] sm:text-[11px] font-black text-[#ff2e63] leading-tight">
                3. PRINT
              </div>
              <div className="text-[8px] min-[360px]:text-[9px] sm:text-[10px] font-semibold text-[#111114] leading-tight">
                Automatic
                <br />
                Print Hoga
              </div>
            </div>
          </div>

          {/* Step 2: UPLOAD & PAY */}
          <div className="mx-auto max-w-[82%] bg-[#fff9ec] border-2 border-[#ece3d2] rounded-xl px-3 py-2 flex items-center gap-3 text-left">
            <div className="w-9 h-9 rounded-full bg-[#ff2e63] text-white flex items-center justify-center shrink-0">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black text-[#ff2e63] leading-tight">2. UPLOAD &amp; PAY</div>
              <div className="text-[10px] font-semibold text-[#111114] leading-snug">
                Apni File Upload Karein Aur Payment Karein
              </div>
            </div>
          </div>

          {/* Highlight Brush Strip */}
          <div className="mx-auto max-w-[88%] bg-[#ffd22e] rounded-lg py-1.5 px-3 flex items-center justify-center gap-2 shadow-xs">
            <Printer className="w-4 h-4 text-[#111114] shrink-0" />
            <span className="text-sm sm:text-base font-black text-[#111114] tracking-wide">
              AUTOMATIC PRINT
            </span>
          </div>

          {/* Payment Options Line */}
          <p className="text-[11px] font-extrabold text-[#111114]">
            Pay Online Or Pay Cash Option Available
          </p>
        </div>

        {/* Bottom Ink Footer Bar */}
        <div className="bg-[#111114] px-4 py-3 flex items-center gap-3 text-left">
          <MapPin className="w-6 h-6 text-[#ffd22e] shrink-0" />
          <div className="min-w-0">
            <div className="text-[9px] font-extrabold text-white tracking-wider uppercase">
              AVAILABLE ONLY AT
            </div>
            <div className="text-sm sm:text-base font-black text-[#ffd22e] truncate">
              {shopName || "ScanAurPrint Shop"}
            </div>
          </div>
        </div>
      </div>

      {/* Portal URL */}
      <div className="text-[11px] font-mono text-slate-600 break-all bg-[#fff9ec] px-3 py-2 rounded-xl border border-[#ece3d2] text-center max-w-md mx-auto">
        {portalUrl}
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2 max-w-md mx-auto print:hidden">
        <button
          type="button"
          disabled={posterBusy || qrError}
          onClick={handleDownloadPoster}
          className="col-span-2 py-2.5 rounded-xl bg-[#111114] hover:bg-slate-800 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{posterBusy ? "Generating A4 Poster..." : "Download A4 Counter Poster (PNG)"}</span>
        </button>
        <button
          type="button"
          disabled={posterBusy || qrError}
          onClick={handlePrintPoster}
          className="py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print Counter Poster</span>
        </button>
        <button
          type="button"
          onClick={onCopyLink}
          className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>{copiedLink ? "Link Copied ✓" : "Copy Print Link"}</span>
        </button>
        <a
          href={`/api/qr/${shopSlug}?format=png&download=1`}
          download={`ScanAurPrint-QR-${shopSlug}.png`}
          className="py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>QR Only (PNG)</span>
        </a>
        <a
          href={`/api/qr/${shopSlug}?format=svg&download=1`}
          download={`ScanAurPrint-QR-${shopSlug}.svg`}
          className="py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>QR Only (SVG)</span>
        </a>
      </div>
    </div>
  );
}
