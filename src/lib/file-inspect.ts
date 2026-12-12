import { PDFDocument } from "pdf-lib";

export interface InspectedFile {
  pageCount: number;
  isEncrypted: boolean;
  autoDetected: boolean;
  isImage: boolean;
}

/**
 * Inspects a selected PDF or image file in the browser.
 * Reads PDF page count via pdf-lib (with ignoreEncryption + regex fallback)
 * and detects password protection so the Aadhaar unlock input can open automatically.
 */
export async function inspectPrintFile(file: File): Promise<InspectedFile> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isImage =
    file.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp"].includes(ext);

  if (isImage) {
    return {
      pageCount: 1,
      isEncrypted: false,
      autoDetected: true,
      isImage: true,
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    try {
      const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      const count = pdfDoc.getPageCount();
      return {
        pageCount: Math.max(1, count || 1),
        isEncrypted: pdfDoc.isEncrypted,
        autoDetected: true,
        isImage: false,
      };
    } catch {
      // Fallback regex scan for non-standard/heavily locked PDFs
      const text = new TextDecoder("latin1").decode(buffer.slice(0, 512 * 1024));
      const isEncrypted = /\/Encrypt\b/.test(text);
      const counts = [...text.matchAll(/\/Type\s*\/Pages\b[\s\S]{0,200}?\/Count\s+(\d+)/g)].map(
        (m) => parseInt(m[1], 10)
      );
      const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
      if (maxCount > 0) {
        return {
          pageCount: maxCount,
          isEncrypted,
          autoDetected: true,
          isImage: false,
        };
      }
      return {
        pageCount: 1,
        isEncrypted,
        autoDetected: false,
        isImage: false,
      };
    }
  } catch {
    return {
      pageCount: 1,
      isEncrypted: false,
      autoDetected: false,
      isImage: false,
    };
  }
}
