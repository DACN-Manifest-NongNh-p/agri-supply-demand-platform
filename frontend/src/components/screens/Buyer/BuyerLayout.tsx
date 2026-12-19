import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { BuyerTopBar } from "./sections/BuyerTopBar";
import { AnnouncementBanner } from "@/components/notifications/AnnouncementBanner";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useMessageSimulation } from "@/lib/messageStore";
import { SELF, startBuyerClock, syncBuyerProfile, syncProcurement } from "./model/store";
import { buyerApi } from "@/lib/verification/api";
import { startFulfilmentClock } from "@/lib/fulfilmentStore";
import { VerificationBanner } from "./ui/parts";
import { syncBuyerDetails } from "@/components/profile/verifiedDetails";
// The buyer area reuses the producer styles (same layout, cards and palette) and adds its own.
import "@/styles/workspace.css";
import "@/styles/supply.css";
import "./styles/Buyer.css";
import "./styles/BuyerFlow.css";
import "./styles/BuyOrders.css";
import "@/styles/scenes.css";
import { sceneOf } from "@/lib/scenes";

/** Shell for all buyer pages: top bar, banners, and the clock that drives deadlines. */
export default function BuyerLayout() {
  const location = useLocation();
  useMessageSimulation();

  // Verification lives on the backend: copy where it stands into the buyer store on every visit.
  useEffect(() => {
    let live = true;
    buyerApi
      .profile()
      .then((profile) => {
        if (!live) return;
        syncBuyerProfile(profile);
        syncBuyerDetails(profile);
      })
      .catch(() => undefined);
    // Demands, proposals and awards (B3.1) live on the backend too.
    void syncProcurement().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    startBuyerClock();
    startFulfilmentClock();
  }, []);

  // Router navigation does not scroll on its own: jump to #section links, otherwise to the top.
  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  return (
    <div className="producer-home buyer-area ws-scene" id="top" data-scene={sceneOf(location.pathname)}>
      <BuyerTopBar />
      <AnnouncementBanner audience="BUYER" />
      {location.pathname !== "/buyer/company" && <VerificationBanner />}
      <Outlet />
      <PartyDrawer viewer={{ area: "buyer", self: SELF }} />
    </div>
  );
}
