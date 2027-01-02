import { UserRound } from "lucide-react";
import { AccountMenu, type AccountLink } from "./AccountMenu";
import { useMyProfile } from "@/lib/profile/api";
import { getKeycloakIdentity, getKeycloakUsername } from "@/lib/keycloak";
import { t } from "@/i18n";

type Props = {
  area: "supplier" | "buyer" | "coordinator" | "admin";
  /** Shown when the account has no organisation, e.g. "Coordinator". */
  roleLabel: string;
  /** More pages for this area, listed under the profile. */
  links?: AccountLink[];
};

/** The account menu of the signed-in areas, filled from the profile on the server. */
export function ProfileMenu({ area, roleLabel, links = [] }: Props) {
  const profile = useMyProfile();
  const identity = getKeycloakIdentity();
  const operating = profile?.operating;
  const fullName = [operating?.lastName, operating?.firstName].filter(Boolean).join(" ");
  return (
    <AccountMenu
      name={operating?.contactName || fullName || identity.name || getKeycloakUsername() || roleLabel}
      org={profile?.legal?.legalName || roleLabel}
      email={profile?.account.loginEmail ?? identity.email}
      photo={profile?.account.avatarUrl ?? null}
      links={[{ label: t("profile.title"), to: `/${area}/profile`, icon: UserRound }, ...links]}
      darkMode={area === "admin"}
      demoReset={area !== "admin"}
    />
  );
}
