import HomeClient from "@/components/HomeClient";
import WaitlistLanding from "@/components/WaitlistLanding";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const isWaitlistMode = process.env.WAITLIST_MODE?.trim().toLowerCase() === "true";
  return isWaitlistMode ? <WaitlistLanding /> : <HomeClient />;
}
