import { Check, Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { language, LANGUAGE_IDS, LANGUAGES, setLanguage, t } from "@/i18n";
import { cn } from "@/lib/utils";

/** Lists the languages as menu items. */
export function LanguageItems({ className }: { className?: string }) {
  return LANGUAGE_IDS.map((id) => (
    <DropdownMenuItem key={id} lang={id} aria-current={id === language || undefined} className={className} onSelect={() => setLanguage(id)}>
      <Languages className={cn(id !== language && "opacity-40")} /> {LANGUAGES[id].name}
      {id === language && <Check className="ml-auto" />}
    </DropdownMenuItem>
  ));
}

/** Shows the current language and opens the list of languages. */
export function LanguageSwitch({ className }: { className?: string }) {
  const current = LANGUAGES[language];
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className={cn("gap-1.5 px-2.5", className)} aria-label={t("workspace.languageName", { name: current.name })}>
          <Languages className="size-4.5" /> {current.shortName}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <LanguageItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
