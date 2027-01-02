// One control that changes between the languages of the app, on the open page.
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { LANGUAGE_IDS, LANGUAGES, setLanguage, t, useLanguage } from "@/i18n";
import { cn } from "@/lib/utils";
import { Flag } from "./Flag";

/** The current language, the one a press changes to, and what to tell a screen reader. */
function useToggle() {
  const language = useLanguage();
  const next = LANGUAGE_IDS[(LANGUAGE_IDS.indexOf(language) + 1) % LANGUAGE_IDS.length];
  return {
    language,
    next,
    label: t("workspace.languageName", { name: LANGUAGES[language].name, next: LANGUAGES[next].name }),
    change: () => void setLanguage(next).catch((error) => console.error("The language did not change", error)),
  };
}

/** The switch as a line of a menu; the menu stays open, so the change is seen at once. */
export function LanguageItem() {
  const { language, next, label, change } = useToggle();
  return (
    <DropdownMenuItem
      aria-label={label}
      title={label}
      onSelect={(event) => {
        event.preventDefault();
        change();
      }}
    >
      <Flag language={language} /> {LANGUAGES[language].name}
      <span className="ml-auto flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <ArrowLeftRight className="size-3.5" /> {LANGUAGES[next].shortName}
      </span>
    </DropdownMenuItem>
  );
}

/** The switch on a menu bar, for a visitor without an account menu. */
export function LanguageSwitch({ className }: { className?: string }) {
  const { language, label, change } = useToggle();
  return (
    <Button variant="ghost" className={cn("gap-1.5 px-2.5", className)} aria-label={label} title={label} onClick={change}>
      <Flag language={language} /> {LANGUAGES[language].shortName}
    </Button>
  );
}
