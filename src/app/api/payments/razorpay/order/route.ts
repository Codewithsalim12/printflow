import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { createRazorpayOrder, bindPendingGatewayOrder } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { jobId, jobIds } = body;

    const targetIds: string[] =
      Array.isArray(jobIds) && jobIds.length > 0
        ? jobIds.filter((x: unknown): x is string => typeof x === "string" && x.length > 0)
        : jobId
        ? [jobId]
        : [];

    if (targetIds.length === 0) {
      return NextResponse.json({ error: "Missing jobId parameter" }, { status: 400 });
    }

    const jobs = [];
    for (const id of targetIds) {
      const j = await JobStore.getJob(id);
      if (j && j.printStatus !== "CANCELLED") {
        jobs.push(j);
      }
    }

    if (jobs.length === 0) {
      return NextResponse.json(
        { error: "Print job not found or expired" },
        { status: 404 }
      );
    }

    const primaryJob = jobs[0];
    const totalAmount = jobs.reduce((sum, j) => sum + j.totalAmount, 0);
    const shopCredentials = await JobStore.getShopGatewayCredentials(primaryJob.shopId);
    const allowDevMock =
      process.env.NODE_ENV !== "production" && process.env.ALLOW_MOCK_PAYMENTS === "true";

    if (!shopCredentials && !allowDevMock) {
      return NextResponse.json(
        {
          error:
            "This shopkeeper has not connected their Razorpay merchant keys yet. Please pay via Direct UPI or Counter Cash.",
        },
        { status: 400 }
      );
    }

    const order = await createRazorpayOrder({
      amountInRupees: totalAmount,
      jobId: primaryJob.id,
      notes: {
        fileName:
          jobs.length > 1
            ? `${primaryJob.originalFileName} (+${jobs.length - 1} more)`
            : primaryJob.originalFileName,
        shopId: primaryJob.shopId,
        batchJobIds: jobs.map((j) => j.id).join(","),
      },
      credentials: shopCredentials || undefined,
    });

    bindPendingGatewayOrder(order.orderId, {
      kind: "PRINT",
      shopId: primaryJob.shopId,
      jobIds: jobs.map((j) => j.id),
      amountInPaise: order.amount,
    });

    return NextResponse.json({
      success: true,
      orderId: order.orderId,
      amount: order.amount,
      currency: order.currency,
      keyId: order.keyId,
      isMock: order.isMock,
      keySource: order.keySource,
      job: {
        id: primaryJob.id,
        fileName: primaryJob.originalFileName,
        totalAmount,
      },
    });
  } catch (error) {
    console.error("Error creating Razorpay order:", error);
    return NextResponse.json({ error: "Failed to initialize payment order" }, { status: 500 });
  }
}
