"use client";

import React, { useState } from "react";
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { Check, Download, FileText, Sparkles, X } from "lucide-react";

export type ResumeTemplateId =
  | "CLASSIC_SERIF"
  | "MODERN_CORAL"
  | "MINIMAL_SLATE"
  | "EXECUTIVE_NAVY"
  | "FRESHER_CLEAN"
  | "TWO_COLUMN_PRO";

interface ResumeTemplateMeta {
  id: ResumeTemplateId;
  name: string;
  tagline: string;
  accentHex: string;
  accentRgb: [number, number, number];
}

const RESUME_TEMPLATES: ResumeTemplateMeta[] = [
  {
    id: "CLASSIC_SERIF",
    name: "Classic Serif",
    tagline: "Formal academic & govt style",
    accentHex: "#111114",
    accentRgb: [0.07, 0.07, 0.08],
  },
  {
    id: "MODERN_CORAL",
    name: "Modern Coral",
    tagline: "Vibrant clean header bar",
    accentHex: "#ff2e63",
    accentRgb: [1, 0.18, 0.39],
  },
  {
    id: "MINIMAL_SLATE",
    name: "Minimal Slate",
    tagline: "Crisp tech & corporate layout",
    accentHex: "#334155",
    accentRgb: [0.2, 0.25, 0.33],
  },
  {
    id: "EXECUTIVE_NAVY",
    name: "Executive Navy",
    tagline: "Bold dark banner resume",
    accentHex: "#1e3a8a",
    accentRgb: [0.12, 0.23, 0.54],
  },
  {
    id: "FRESHER_CLEAN",
    name: "Fresher Clean",
    tagline: "Education-first placement format",
    accentHex: "#0f766e",
    accentRgb: [0.06, 0.46, 0.43],
  },
  {
    id: "TWO_COLUMN_PRO",
    name: "Two-Column Pro",
    tagline: "Skills sidebar + main body",
    accentHex: "#b45309",
    accentRgb: [0.71, 0.33, 0.04],
  },
];

interface ResumeFormState {
  fullName: string;
  headline: string;
  phone: string;
  email: string;
  city: string;
  summary: string;
  education: string;
  experience: string;
  skills: string;
}

const EMPTY_FORM: ResumeFormState = {
  fullName: "",
  headline: "",
  phone: "",
  email: "",
  city: "",
  summary: "",
  education: "",
  experience: "",
  skills: "",
};

const SAMPLE_FORM: ResumeFormState = {
  fullName: "Aarav Sharma",
  headline: "Computer Science Graduate | Junior Web Developer",
  phone: "+91 98765 43210",
  email: "aarav.sharma@example.com",
  city: "Jaipur, Rajasthan",
  summary:
    "Detail-oriented B.Tech graduate skilled in TypeScript, React, Node.js, and SQL databases. Built responsive college portal tools and automated document workflows.",
  education:
    "B.Tech in Computer Science, RTU Kota (2021 - 2025) - 8.4 CGPA\nClass XII (CBSE), St. Xavier's School (2021) - 91%",
  experience:
    "Web Development Intern, Jaipur Tech Studio (May 2024 - Aug 2024)\n- Built customer dashboards with Next.js and Tailwind CSS.\n- Reduced page load time by 32% using API response caching.",
  skills: "TypeScript, React, Next.js, Node.js, PostgreSQL, Git, MS Office, Hindi & English",
};

interface ResumeMakerModalProps {
  onClose: () => void;
  onAttachFile: (pdfFile: File) => void;
}

/**
 * pdf-lib StandardFonts use WinAnsi encoding; replace unsupported characters safely.
 */
function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[•●▪]/g, "-")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/₹/g, "Rs.")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, " ");
}

function wrapTextLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = toWinAnsiSafe(text);
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export default function ResumeMakerModal({
  onClose,
  onAttachFile,
}: ResumeMakerModalProps) {
  const [templateId, setTemplateId] = useState<ResumeTemplateId>("MODERN_CORAL");
  const [form, setForm] = useState<ResumeFormState>(EMPTY_FORM);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const selectedTemplate =
    RESUME_TEMPLATES.find((t) => t.id === templateId) || RESUME_TEMPLATES[0];

  const updateField = (key: keyof ResumeFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const buildResumePdf = async (): Promise<File> => {
    const pdfDoc = await PDFDocument.create();
    const isSerif = templateId === "CLASSIC_SERIF";
    const bodyFont = await pdfDoc.embedFont(
      isSerif ? StandardFonts.TimesRoman : StandardFonts.Helvetica
    );
    const boldFont = await pdfDoc.embedFont(
      isSerif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold
    );

    const pageW = 595.28;
    const pageH = 841.89;
    const margin = 42;
    const [ar, ag, ab] = selectedTemplate.accentRgb;
    const accentColor = rgb(ar, ag, ab);
    const darkText = rgb(0.1, 0.11, 0.14);
    const mutedText = rgb(0.38, 0.42, 0.49);

    let page: PDFPage = pdfDoc.addPage([pageW, pageH]);
    let y = pageH - margin;
    let isFirstPage = true;

    const ensureSpace = (neededHeight: number) => {
      if (y - neededHeight < margin) {
        page = pdfDoc.addPage([pageW, pageH]);
        y = pageH - margin;
        isFirstPage = false;
        return true;
      }
      return false;
    };

    const nameText = toWinAnsiSafe(form.fullName.trim() || "Your Full Name");
    const headlineText = toWinAnsiSafe(form.headline.trim());
    const contactParts = [form.phone.trim(), form.email.trim(), form.city.trim()]
      .filter(Boolean)
      .map(toWinAnsiSafe);
    const contactLine = contactParts.join("  |  ");

    const headerMaxW = pageW - margin * 2;
    const nameLines = wrapTextLines(nameText, boldFont, 21, headerMaxW);
    const headlineLines = headlineText ? wrapTextLines(headlineText, bodyFont, 10.5, headerMaxW) : [];
    const contactLines = contactLine ? wrapTextLines(contactLine, bodyFont, 9.5, headerMaxW) : [];

    // Header styling per template family
    if (templateId === "EXECUTIVE_NAVY" || templateId === "MODERN_CORAL") {
      const bannerH =
        24 +
        nameLines.length * 24 +
        headlineLines.length * 14 +
        contactLines.length * 13 +
        14;
      page.drawRectangle({
        x: 0,
        y: pageH - bannerH,
        width: pageW,
        height: bannerH,
        color: accentColor,
      });
      let hy = pageH - 34;
      for (const l of nameLines) {
        if (l) {
          page.drawText(l, { x: margin, y: hy, size: 21, font: boldFont, color: rgb(1, 1, 1) });
        }
        hy -= 24;
      }
      for (const l of headlineLines) {
        if (l) {
          page.drawText(l, {
            x: margin,
            y: hy,
            size: 10.5,
            font: bodyFont,
            color: rgb(0.95, 0.96, 1),
          });
        }
        hy -= 14;
      }
      for (const l of contactLines) {
        if (l) {
          page.drawText(l, {
            x: margin,
            y: hy,
            size: 9.5,
            font: bodyFont,
            color: rgb(0.95, 0.96, 1),
          });
        }
        hy -= 13;
      }
      y = pageH - bannerH - 22;
    } else {
      for (const l of nameLines) {
        if (l) {
          page.drawText(l, { x: margin, y, size: 21, font: boldFont, color: accentColor });
        }
        y -= 24;
      }
      y += 6;
      for (const l of headlineLines) {
        if (l) {
          page.drawText(l, { x: margin, y, size: 11, font: bodyFont, color: darkText });
        }
        y -= 15;
      }
      for (const l of contactLines) {
        if (l) {
          page.drawText(l, { x: margin, y, size: 9.5, font: bodyFont, color: mutedText });
        }
        y -= 13;
      }
      page.drawLine({
        start: { x: margin, y },
        end: { x: pageW - margin, y },
        thickness: 1.5,
        color: accentColor,
      });
      y -= 20;
    }

    const drawSection = (
      title: string,
      body: string,
      maxWidth: number,
      startX: number,
      fullWidthOnOverflow = false
    ) => {
      if (!body.trim()) return;
      ensureSpace(44);
      let activeX = fullWidthOnOverflow && !isFirstPage ? margin : startX;
      let activeW = fullWidthOnOverflow && !isFirstPage ? pageW - margin * 2 : maxWidth;

      page.drawText(toWinAnsiSafe(title.toUpperCase()), {
        x: activeX,
        y,
        size: 10.5,
        font: boldFont,
        color: accentColor,
      });
      y -= 5;
      page.drawLine({
        start: { x: activeX, y },
        end: { x: activeX + activeW, y },
        thickness: 0.75,
        color: rgb(0.86, 0.88, 0.91),
      });
      y -= 14;

      const lines = wrapTextLines(body, bodyFont, 10, activeW);
      for (const line of lines) {
        if (ensureSpace(16) && fullWidthOnOverflow) {
          activeX = margin;
          activeW = pageW - margin * 2;
        }
        if (line) {
          page.drawText(line, {
            x: activeX,
            y,
            size: 10,
            font: bodyFont,
            color: darkText,
          });
        }
        y -= line ? 14 : 7;
      }
      y -= 10;
    };

    if (templateId === "TWO_COLUMN_PRO") {
      // Left sidebar (Skills & Contact Summary) + Right main column
      const sidebarW = 165;
      const gap = 20;
      const mainX = margin + sidebarW + gap;
      const mainW = pageW - margin - mainX;
      const startY = y;

      // Sidebar background strip
      page.drawRectangle({
        x: margin - 6,
        y: margin,
        width: sidebarW + 6,
        height: startY - margin + 6,
        color: rgb(0.98, 0.97, 0.94),
      });

      // Draw sidebar sections & collect any overflow lines so nothing is silently lost
      let sideY = startY - 8;
      const overflowBlocks: { label: string; lines: string[] }[] = [];
      const drawSidebarBlock = (label: string, text: string) => {
        if (!text.trim()) return;
        const lines = wrapTextLines(text, bodyFont, 9.2, sidebarW - 10);
        if (sideY < margin + 28) {
          overflowBlocks.push({ label, lines });
          return;
        }
        page.drawText(label.toUpperCase(), {
          x: margin + 4,
          y: sideY,
          size: 9.5,
          font: boldFont,
          color: accentColor,
        });
        sideY -= 14;
        for (let i = 0; i < lines.length; i++) {
          const l = lines[i];
          if (sideY < margin + 12) {
            overflowBlocks.push({ label: `${label} (cont.)`, lines: lines.slice(i) });
            break;
          }
          if (l) {
            page.drawText(l, {
              x: margin + 4,
              y: sideY,
              size: 9.2,
              font: bodyFont,
              color: darkText,
            });
          }
          sideY -= l ? 13 : 6;
        }
        sideY -= 12;
      };

      drawSidebarBlock("Key Skills", form.skills);
      drawSidebarBlock("Profile Summary", form.summary);

      // Right column sections
      y = startY;
      drawSection("Experience & Projects", form.experience, mainW, mainX, true);
      drawSection("Education", form.education, mainW, mainX, true);

      for (const blk of overflowBlocks) {
        drawSection(blk.label, blk.lines.join("\n"), pageW - margin * 2, margin, true);
      }
    } else if (templateId === "FRESHER_CLEAN") {
      const contentW = pageW - margin * 2;
      drawSection("Career Objective", form.summary, contentW, margin);
      drawSection("Education", form.education, contentW, margin);
      drawSection("Technical & Soft Skills", form.skills, contentW, margin);
      drawSection("Internships & Projects", form.experience, contentW, margin);
    } else {
      const contentW = pageW - margin * 2;
      drawSection("Professional Summary", form.summary, contentW, margin);
      drawSection("Experience & Projects", form.experience, contentW, margin);
      drawSection("Education", form.education, contentW, margin);
      drawSection("Skills", form.skills, contentW, margin);
    }

    const pdfBytes = await pdfDoc.save();
    const cleanName = (form.fullName.trim() || "My-Resume")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-|-$/g, "");
    return new File([new Uint8Array(pdfBytes)], `Resume-${cleanName}.pdf`, {
      type: "application/pdf",
    });
  };

  const hasContent = Boolean(form.fullName.trim() && (form.education.trim() || form.experience.trim() || form.skills.trim()));

  const handleAttach = async () => {
    if (!hasContent || generating) return;
    setGenerating(true);
    setErrorMsg("");
    try {
      const pdfFile = await buildResumePdf();
      onAttachFile(pdfFile);
    } catch {
      setErrorMsg("Could not generate resume PDF. Please check your text and try again.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!hasContent || generating) return;
    setGenerating(true);
    setErrorMsg("");
    try {
      const pdfFile = await buildResumePdf();
      const url = URL.createObjectURL(pdfFile);
      const a = document.createElement("a");
      a.href = url;
      a.download = pdfFile.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg("Could not download resume PDF. Please try again.");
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
        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#ece3d2] flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#ece3d2] bg-[#fffdf8]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#fff2f5] text-[#ff2e63] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black text-[#111114]">
                Quick Resume Maker (6 Templates)
              </div>
              <div className="text-[10px] text-slate-500 font-medium">
                Generates A4 PDF and attaches straight to print queue
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setForm(SAMPLE_FORM)}
              className="px-2.5 py-1 rounded-lg bg-[#fff9ec] border border-[#fde68a] text-[10px] font-black text-amber-900 flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3 text-[#ff5722]" />
              <span>Fill Sample</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto text-xs">
          {/* 6 Template Selector */}
          <div>
            <div className="text-[11px] font-black text-[#111114] mb-1.5">
              Choose Template (6 Styles)
            </div>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 gap-1.5">
              {RESUME_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplateId(tpl.id)}
                  className={`p-2.5 rounded-xl border-2 text-left transition ${
                    templateId === tpl.id
                      ? "border-[#ff2e63] bg-[#fff2f5]"
                      : "border-[#ece3d2] bg-white"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: tpl.accentHex }}
                    />
                    <span className="text-xs font-black text-[#111114]">
                      {tpl.name}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{tpl.tagline}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Full Name *"
              value={form.fullName}
              onChange={(e) => updateField("fullName", e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] font-bold focus:outline-none focus:border-[#ff2e63]"
            />
            <input
              type="text"
              placeholder="Target Role / Headline"
              value={form.headline}
              onChange={(e) => updateField("headline", e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] font-medium focus:outline-none focus:border-[#ff2e63]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Phone"
              value={form.phone}
              onChange={(e) => updateField("phone", e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] text-[11px] focus:outline-none focus:border-[#ff2e63]"
            />
            <input
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] text-[11px] focus:outline-none focus:border-[#ff2e63]"
            />
            <input
              type="text"
              placeholder="City"
              value={form.city}
              onChange={(e) => updateField("city", e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] text-[11px] focus:outline-none focus:border-[#ff2e63]"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Profile Summary / Career Objective"
            value={form.summary}
            onChange={(e) => updateField("summary", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] text-[11px] focus:outline-none focus:border-[#ff2e63]"
          />

          <textarea
            rows={2}
            placeholder="Education (College / School, Year, Percentage/CGPA) *"
            value={form.education}
            onChange={(e) => updateField("education", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] text-[11px] focus:outline-none focus:border-[#ff2e63]"
          />

          <textarea
            rows={3}
            placeholder="Experience / Internships / Projects"
            value={form.experience}
            onChange={(e) => updateField("experience", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] text-[11px] focus:outline-none focus:border-[#ff2e63]"
          />

          <input
            type="text"
            placeholder="Skills (comma separated, e.g. Excel, Tally, Python, Hindi)"
            value={form.skills}
            onChange={(e) => updateField("skills", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#fffdf8] text-[11px] focus:outline-none focus:border-[#ff2e63]"
          />

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold">
              {errorMsg}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!hasContent || generating}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1.5 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={handleAttach}
              disabled={!hasContent || generating}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black flex items-center justify-center gap-1.5 shadow-md disabled:opacity-40"
            >
              <Check className="w-4 h-4" />
              <span>{generating ? "Generating PDF..." : "Attach Resume PDF to Print Queue"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
