// The flag that stands for each language. Drawn here: Windows does not show flag emoji.
import type { ReactNode } from "react";
import type { Language } from "@/i18n";

const FLAGS: Record<Language, ReactNode> = {
  vi: (
    <>
      <rect width="30" height="20" fill="#da251d" />
      <path fill="#ff0" d="M15 4l1.35 4.15h4.36l-3.53 2.56 1.35 4.14L15 12.29l-3.53 2.56 1.35-4.14-3.53-2.56h4.36z" />
    </>
  ),
  // The Union Jack, for English (en-GB).
  en: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0l30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" />
      <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6.6" />
      <path d="M15 0v20M0 10h30" stroke="#c8102e" strokeWidth="4" />
    </>
  ),
};

/** Decoration beside the name of the language; the name is what is read out. */
export function Flag({ language }: { language: Language }) {
  return (
    // "size-auto" keeps menus and buttons from squeezing the flag into their square icon size.
    <svg viewBox="0 0 30 20" aria-hidden className="size-auto h-3.5 w-5 shrink-0 rounded-sm">
      {FLAGS[language]}
    </svg>
  );
}
