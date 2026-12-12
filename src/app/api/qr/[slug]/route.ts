import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { JobStore } from "@/lib/store";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const shop = await JobStore.getShop(slug);
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") || "svg").toLowerCase();
    const isDownload = searchParams.get("download") === "1";

    const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin || "http://localhost:3000";
    const targetUrl = `${origin}/print/${slug}`;

    if (format === "png") {
      const pngBuffer = await QRCode.toBuffer(targetUrl, {
        type: "png",
        width: 800,
        margin: 2,
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
      });

      return new NextResponse(new Uint8Array(pngBuffer), {
        headers: {
          "Content-Type": "image/png",
          ...(isDownload
            ? { "Content-Disposition": `attachment; filename="PrintFlow-QR-${slug}.png"` }
            : {}),
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    // Default: high resolution SVG for crisp counter standee printing
    const svgString = await QRCode.toString(targetUrl, {
      type: "svg",
      width: 400,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    });

    return new NextResponse(svgString, {
      headers: {
        "Content-Type": "image/svg+xml",
        ...(isDownload
          ? { "Content-Disposition": `attachment; filename="PrintFlow-QR-${slug}.svg"` }
          : {}),
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (error) {
    console.error("Error generating QR code:", error);
    return NextResponse.json({ error: "Failed to generate QR code" }, { status: 500 });
  }
}
