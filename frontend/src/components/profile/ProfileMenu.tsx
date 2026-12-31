import { UserRound } from "lucide-react";
import { AccountMenu, type AccountLink } from "./AccountMenu";
import { useProfile, type ProfileArea } from "./profileStore";
import { t } from "@/i18n";

type Props = {
  area: ProfileArea;
  /** Shown when the account has no organisation, e.g. "Coordinator". */
  roleLabel: string;
  /** More pages for this area, listed under "Your profile". */
  links?: AccountLink[];
  /** False for an area without a profile page (coordinator). */
  profilePage?: boolean;
};

/** The account menu of the supplier, buyer and coordinator areas, filled from the profile. */
export function ProfileMenu({ area, roleLabel, links = [], profilePage = true }: Props) {
  const profile = useProfile(area);
  return (
    <AccountMenu
      name={profile.name}
      org={profile.org.name || roleLabel}
      email={profile.email}
      photo={profile.photo}
      links={profilePage ? [{ label: t("profile.yourProfile"), to: `/${area}/profile`, icon: UserRound }, ...links] : links}
      demoReset
    />
  );
}
