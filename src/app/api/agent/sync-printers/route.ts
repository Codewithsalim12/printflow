import { NextRequest, NextResponse } from "next/server";
import { JobStore, shouldUseMockDb } from "@/lib/store";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const token =
      authHeader?.replace("Bearer ", "").trim() ||
      searchParams.get("token") ||
      request.headers.get("x-agent-token") ||
      "";

    const shop = await JobStore.getShopByToken(token);
    if (!shop) {
      return NextResponse.json(
        { error: "Unauthorized. Invalid agent pairing token or Shop ID." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { printers } = body;

    if (!Array.isArray(printers)) {
      return NextResponse.json({ error: "Invalid printers payload" }, { status: 400 });
    }

    const machineName = request.headers.get("x-agent-machine") || searchParams.get("machine") || undefined;
    const agentVersion = request.headers.get("x-agent-version") || undefined;
    await JobStore.recordAgentHeartbeat(shop.id, machineName, agentVersion);

    console.log(`[Agent Sync] Received ${printers.length} detected Windows printers for shop ${shop.id}`);

    // Update in-memory store for this specific shop
    JobStore.updateSyncedPrinters(shop.id, printers);

    // Update in database if connected and not in mock mode
    if (!shouldUseMockDb()) {
      try {
        for (const p of printers) {
          const isColorGuess = /color|epson|deskjet|ink|l3150|l3210|dcp|brother/i.test(p.name);
          const supportsDuplexGuess = /duplex|brother|hp laserjet.*d/i.test(p.name);

          await prisma.printer.upsert({
            where: { id: `printer_${shop.id}_${p.name.replace(/\W+/g, "_")}` },
            update: {
              status: "ONLINE",
              lastSeenAt: new Date(),
              paperSizes: p.paperSizes || ["A4", "Legal"],
            },
            create: {
              id: `printer_${shop.id}_${p.name.replace(/\W+/g, "_")}`,
              shopId: shop.id,
              name: p.name,
              systemName: p.name,
              isColor: isColorGuess,
              supportsDuplex: supportsDuplexGuess,
              paperSizes: p.paperSizes || ["A4", "Legal"],
              isDefaultBw: !isColorGuess,
              isDefaultColor: isColorGuess,
              status: "ONLINE",
              lastSeenAt: new Date(),
            },
          });
        }
      } catch {
        // Memory fallback active in dev
      }
    }

    const updatedShop = await JobStore.getShopById(shop.id);

    return NextResponse.json({
      success: true,
      shopId: shop.id,
      shopName: shop.name,
      defaultBwPrinter: updatedShop?.defaultBwPrinter || "",
      defaultColorPrinter: updatedShop?.defaultColorPrinter || "",
      message: `Successfully synced ${printers.length} hardware printers`,
      detectedPrinters: printers.map((p) => p.name),
    });
  } catch (error) {
    console.error("Printer sync error:", error);
    return NextResponse.json({ error: "Failed to sync printers" }, { status: 500 });
  }
}
