import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "#fffdf8",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              background: "linear-gradient(135deg, #ff2e63, #ff6b35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: "34px",
              fontWeight: 900,
            }}
          >
            P
          </div>
          <div style={{ fontSize: "36px", fontWeight: 900, color: "#111114" }}>
            PrintFlow
          </div>
          <div
            style={{
              marginLeft: "12px",
              padding: "8px 18px",
              borderRadius: "999px",
              background: "#fff2f5",
              color: "#ff2e63",
              fontSize: "20px",
              fontWeight: 800,
            }}
          >
            0% Commission • DPDP 2023 Compliant
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 900,
              lineHeight: 1.1,
              color: "#16162e",
            }}
          >
            Smart QR Self-Service Printing for Indian Shops
          </div>
          <div style={{ fontSize: "28px", color: "#54595f", fontWeight: 600 }}>
            Scan QR • Upload PDF or Photos • Pay Direct UPI / Razorpay • Auto-Print
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid #ece3d2",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#6b7280",
            fontWeight: 700,
          }}
        >
          <span>Works with any USB / Windows Printer</span>
          <span style={{ color: "#ff2e63" }}>printflow.in</span>
        </div>
      </div>
    ),
    size
  );
}
