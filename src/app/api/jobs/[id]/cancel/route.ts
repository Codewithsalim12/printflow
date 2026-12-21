import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { getAuthorizedCustomerJobIds, getSessionFromRequest } from "@/lib/auth";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = getSessionFromRequest(request);
    const authorizedCustomerIds = getAuthorizedCustomerJobIds(request);
    const body = await request.json().catch(() => ({}));
    const requestedIds: string[] =
      Array.isArray(body.jobIds) && body.jobIds.length > 0
        ? body.jobIds.filter((x: unknown): x is string => typeof x === "string" && x.length > 0)
        : [id];

    const results = [];
    for (const targetId of requestedIds) {
      const existing = await JobStore.getJob(targetId);
      if (!existing) {
        results.push({ id: targetId, ok: false, error: "Job not found" });
        continue;
      }
      const allowed =
        (session && session.shopId === existing.shopId) || authorizedCustomerIds.has(targetId);
      if (!allowed) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const res = await JobStore.cancelJob(targetId, "Cancelled by customer");
      results.push({ id: targetId, ...res });
    }

    const cancelledJobs = results.filter((r) => r.ok && r.job).map((r) => r.job!);
    if (cancelledJobs.length === 0) {
      const firstError = results[0]?.error || "Unable to cancel job";
      const status = firstError.includes("not found") ? 404 : 409;
      return NextResponse.json({ error: firstError }, { status });
    }

    return NextResponse.json({
      success: true,
      job: cancelledJobs[0],
      jobs: cancelledJobs,
      message: "Print order cancelled and uploaded file(s) permanently deleted.",
    });
  } catch (error) {
    console.error("Error cancelling job:", error);
    return NextResponse.json({ error: "Failed to cancel job" }, { status: 500 });
  }
}
