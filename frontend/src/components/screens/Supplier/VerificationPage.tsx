// B0.1–B0.2: the supplier's identity, verified on its own. Production areas have their own page.
import { useEffect } from "react";
import { LoadFailed, Loading } from "@/components/verification/VerificationKit";
import { refreshSummary, supplierApi, useResource } from "@/lib/verification/api";
import type { SupplierProfile } from "@/lib/verification/types";
import { syncVerification } from "./model/store";
import { IdentityPanel } from "./verification/IdentityPanel";

export default function VerificationPage() {
  const profile = useResource(() => supplierApi.profile());

  useEffect(() => {
    if (profile.data) syncVerification(profile.data, null);
  }, [profile.data]);

  const onProfile = (next: SupplierProfile) => {
    profile.replace(next);
    void refreshSummary();
  };

  if (profile.error && !profile.data) {
    return (
      <main className="ph-main bf-page">
        <LoadFailed problem={profile.error} onRetry={profile.reload} />
      </main>
    );
  }
  if (!profile.data) {
    return (
      <main className="ph-main bf-page">
        <Loading />
      </main>
    );
  }
  return <IdentityPanel profile={profile.data} onChange={onProfile} />;
}
