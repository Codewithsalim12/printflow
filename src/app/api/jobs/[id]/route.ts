import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const idsParam = new URL(request.url).searchParams.get("ids");

    if (idsParam) {
      const ids = idsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15);
      const jobs = [];
      for (const itemId of ids) {
        const j = await JobStore.getJob(itemId);
        if (j) {
          const safe = { ...j };
          delete safe.pdfPassword;
          jobs.push(safe);
        }
      }
      if (jobs.length === 0) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 });
      }
      return NextResponse.json({ job: jobs[0], jobs });
    }

    const job = await JobStore.getJob(id);
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const safeJob = { ...job };
    delete safeJob.pdfPassword;
    return NextResponse.json({ job: safeJob });
  } catch (error) {
    console.error("Error fetching job:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
