import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, clearSessionCookie } from "@/lib/auth";
import { JobStore } from "@/lib/store";

export async function DELETE(request: NextRequest) {
  try {
    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }
    if (session.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only the shop owner can delete this account." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const confirmText = typeof body.confirmText === "string" ? body.confirmText.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (confirmText !== "DELETE") {
      return NextResponse.json(
        { error: 'Please type "DELETE" in capital letters to confirm permanent deletion.' },
        { status: 400 }
      );
    }

    if (!password) {
      return NextResponse.json(
        { error: "Please enter your account password to confirm deletion." },
        { status: 400 }
      );
    }

    const auth = await JobStore.authenticateShopkeeper(session.email, password);
    if (!auth || auth.shop.id !== session.shopId) {
      return NextResponse.json(
        { error: "Incorrect password. Account was not deleted." },
        { status: 401 }
      );
    }

    const deleted = await JobStore.deleteShopAccount(session.shopId);
    if (!deleted) {
      return NextResponse.json(
        { error: "Failed to delete shop account. Please try again." },
        { status: 500 }
      );
    }

    const response = NextResponse.json({
      success: true,
      message: "Your PrintFlow shop and account data have been permanently deleted.",
    });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    console.error("Account deletion error:", error);
    return NextResponse.json({ error: "Failed to delete account" }, { status: 500 });
  }
}
