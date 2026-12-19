import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  const phone = request.nextUrl.searchParams.get("phone") || "";
  const cleanPhone = phone.replace(/\D/g, "").slice(-10);
  if (cleanPhone.length !== 10) {
    return NextResponse.json({ registered: false });
  }
  const result = await JobStore.isPhoneRegistered(cleanPhone);
  return NextResponse.json(result);
}
