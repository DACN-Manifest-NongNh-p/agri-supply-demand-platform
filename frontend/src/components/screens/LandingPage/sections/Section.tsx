// The frame of a landing section, and the row of steps two of them share.
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "./Reveal";

export function LandingSection({ id, eyebrow, title, muted, children }: { id: string; eyebrow: string; title: string; muted?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-14 py-14 md:py-20", muted && "bg-muted")}>
      <div className="mx-auto max-w-[78rem] px-4">
        <Reveal>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="mt-2 text-3xl font-semibold">{title}</h2>
        </Reveal>
        <Reveal delay={80} className="mt-8 md:mt-10">
          {children}
        </Reveal>
      </div>
    </section>
  );
}

/** Steps joined by a line: across on a wide screen, down on a phone. */
export function Steps({ items, center }: { items: { icon: LucideIcon; title: string; body: string }[]; center?: boolean }) {
  return (
    <ol className="grid md:auto-cols-fr md:grid-flow-col">
      {items.map(({ icon: Icon, title, body }, index) => (
        <li key={title} className={cn("relative flex gap-4 max-md:pb-7 max-md:last:pb-0 md:flex-col", center && "md:items-center md:text-center")}>
          {index < items.length - 1 && <span aria-hidden="true" className={cn("absolute top-14 bottom-0 left-[26px] w-1 bg-border md:top-[26px] md:bottom-auto md:left-14 md:h-1 md:w-[calc(100%-3.5rem)]", center && "md:left-[calc(50%+1.75rem)]")} />}
          <span className="grid size-14 shrink-0 place-items-center rounded-full border bg-card text-primary">
            <Icon aria-hidden="true" className="size-6" />
          </span>
          <div className={cn("max-md:pt-1", center ? "md:px-2" : "md:pr-8")}>
            <h3 className="text-lg font-semibold">{title}</h3>
            <p className="mt-0.5 text-muted-foreground">{body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
