import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import os from "os";
import path from "path";
import { execSync } from "child_process";
import { getSessionFromRequest } from "@/lib/auth";
import { JobStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  let stagingDir: string | null = null;
  let tempZipPath: string | null = null;

  try {
    const session = getSessionFromRequest(request);

    let shop = null;
    if (session?.shopId) {
      shop = await JobStore.getShopById(session.shopId);
    }

    const includeExe = request.nextUrl.searchParams.get("mode") !== "lite";
    const downloadsDir = path.resolve(process.cwd(), "public/downloads");
    const defaultZipPath = path.resolve(downloadsDir, "printflow-agent.zip");

    // Personalized bundle when a shopkeeper is logged in
    if (shop) {
      const agentSrcDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "agent");
      const uniqueSuffix = `${shop.slug}_${Date.now()}`;
      stagingDir = path.join(/*turbopackIgnore: true*/ os.tmpdir(), `printflow_agent_${uniqueSuffix}`);
      tempZipPath = path.join(/*turbopackIgnore: true*/ os.tmpdir(), `printflow_agent_${uniqueSuffix}.zip`);

      fs.mkdirSync(stagingDir, { recursive: true });
      const items = [
        "printflow-agent.mjs",
        "start-agent.bat",
        "install-autostart.bat",
        "uninstall-autostart.bat",
        "run-silent.vbs",
        ...(includeExe ? ["PrintFlow-Agent.exe"] : []),
      ];

      for (const item of items) {
        const src = path.join(/*turbopackIgnore: true*/ agentSrcDir, item);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(/*turbopackIgnore: true*/ stagingDir, item));
        }
      }

      const binSrc = path.join(/*turbopackIgnore: true*/ agentSrcDir, "bin");
      if (fs.existsSync(binSrc)) {
        fs.cpSync(binSrc, path.join(/*turbopackIgnore: true*/ stagingDir, "bin"), { recursive: true });
      }

      const apiUrl =
        process.env.NEXT_PUBLIC_APP_URL ||
        request.nextUrl.origin ||
        "http://localhost:3000";

      const personalizedConfig = {
        apiUrl,
        agentToken: shop.apiToken,
        shopId: shop.id,
        shopName: shop.name,
      };
      fs.writeFileSync(
        path.join(/*turbopackIgnore: true*/ stagingDir, "config.json"),
        JSON.stringify(personalizedConfig, null, 2),
        "utf-8"
      );

      execSync(
        `powershell -NoProfile -Command "Compress-Archive -Path '${stagingDir}\\*' -DestinationPath '${tempZipPath}' -Force"`,
        { stdio: "ignore" }
      );

      const fileBuffer = fs.readFileSync(/*turbopackIgnore: true*/ tempZipPath);
      const safeSlug = shop.slug.replace(/[^a-z0-9-]/gi, "-");

      return new NextResponse(new Uint8Array(fileBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="PrintFlow-Agent-${safeSlug}.zip"`,
          "Content-Length": fileBuffer.length.toString(),
          "Cache-Control": "no-store",
        },
      });
    }

    // Fallback default zip if unauthenticated
    if (!fs.existsSync(defaultZipPath)) {
      if (!fs.existsSync(downloadsDir)) {
        fs.mkdirSync(downloadsDir, { recursive: true });
      }
      execSync(
        'powershell -NoProfile -Command "Compress-Archive -Path \'agent\\printflow-agent.mjs\',\'agent\\PrintFlow-Agent.exe\',\'agent\\start-agent.bat\',\'agent\\install-autostart.bat\',\'agent\\uninstall-autostart.bat\',\'agent\\run-silent.vbs\',\'agent\\config.json\',\'agent\\bin\' -DestinationPath \'public\\downloads\\printflow-agent.zip\' -Force"',
        { stdio: "ignore" }
      );
    }

    if (!fs.existsSync(defaultZipPath)) {
      return NextResponse.json({ error: "Agent package not ready" }, { status: 404 });
    }

    const fileBuffer = fs.readFileSync(defaultZipPath);
    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="PrintFlow-Agent-v2.zip"',
        "Content-Length": fileBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error("Agent download error:", error);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  } finally {
    if (stagingDir) {
      try {
        fs.rmSync(/*turbopackIgnore: true*/ stagingDir, { recursive: true, force: true });
      } catch {}
    }
    if (tempZipPath) {
      try {
        fs.rmSync(/*turbopackIgnore: true*/ tempZipPath, { force: true });
      } catch {}
    }
  }
}
