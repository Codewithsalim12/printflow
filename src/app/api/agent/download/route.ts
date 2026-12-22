import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getSessionFromRequest } from "@/lib/auth";
import { JobStore } from "@/lib/store";
import { createZipBuffer, ZipEntryInput } from "@/lib/zip";

const DEFAULT_AGENT_EXE_URL =
  "https://github.com/Codewithsalim12/printflow/releases/download/agent-v2/PrintFlow-Agent.exe";
const DEFAULT_SUMATRA_EXE_URL =
  "https://github.com/Codewithsalim12/printflow/releases/download/agent-v2/SumatraPDF.exe";

const AGENT_SCRIPT_FILES = [
  "printflow-agent.mjs",
  "start-agent.bat",
  "install-autostart.bat",
  "uninstall-autostart.bat",
  "run-silent.vbs",
];

function collectSmallAgentEntries(agentSrcDir: string): ZipEntryInput[] {
  const entries: ZipEntryInput[] = [];
  for (const item of AGENT_SCRIPT_FILES) {
    const filePath = path.join(/*turbopackIgnore: true*/ agentSrcDir, item);
    if (fs.existsSync(filePath)) {
      entries.push({
        name: item,
        data: fs.readFileSync(/*turbopackIgnore: true*/ filePath),
      });
    }
  }
  const sumatraSettings = path.join(
    /*turbopackIgnore: true*/ agentSrcDir,
    "bin",
    "SumatraPDF-settings.txt"
  );
  if (fs.existsSync(sumatraSettings)) {
    entries.push({
      name: "bin/SumatraPDF-settings.txt",
      data: fs.readFileSync(/*turbopackIgnore: true*/ sumatraSettings),
    });
  }
  return entries;
}

export async function GET(request: NextRequest) {
  try {
    const session = getSessionFromRequest(request);
    let shop = null;
    if (session?.shopId) {
      shop = await JobStore.getShopById(session.shopId);
    }

    const agentSrcDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "agent");
    const entries = collectSmallAgentEntries(agentSrcDir);

    if (entries.length === 0) {
      return NextResponse.json(
        { error: "Agent script package is not available on this server." },
        { status: 404 }
      );
    }

    const apiUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      request.nextUrl.origin ||
      "http://localhost:3000";

    const agentExeUrl = (process.env.AGENT_EXE_URL || DEFAULT_AGENT_EXE_URL).trim();
    const sumatraExeUrl = (process.env.SUMATRA_EXE_URL || DEFAULT_SUMATRA_EXE_URL).trim();

    if (shop) {
      const personalizedConfig = {
        apiUrl,
        agentToken: shop.apiToken,
        shopId: shop.id,
        shopName: shop.name,
        agentExeUrl,
        sumatraExeUrl,
      };
      entries.push({
        name: "config.json",
        data: Buffer.from(JSON.stringify(personalizedConfig, null, 2), "utf-8"),
      });

      const zipBuffer = createZipBuffer(entries);
      const safeSlug = shop.slug.replace(/[^a-z0-9-]/gi, "-");

      return new NextResponse(new Uint8Array(zipBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="ScanAurPrint-Agent-${safeSlug}.zip"`,
          "Content-Length": zipBuffer.length.toString(),
          "Cache-Control": "no-store",
        },
      });
    }

    const defaultConfig = {
      apiUrl,
      agentToken: "",
      shopId: "",
      shopName: "",
      agentExeUrl,
      sumatraExeUrl,
    };
    entries.push({
      name: "config.json",
      data: Buffer.from(JSON.stringify(defaultConfig, null, 2), "utf-8"),
    });

    const zipBuffer = createZipBuffer(entries);
    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="ScanAurPrint-Agent-v2.zip"',
        "Content-Length": zipBuffer.length.toString(),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Agent download error:", error);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  }
}
