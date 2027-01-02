import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/**
 * A side sheet to work on one row without leaving the list. Fixed order: name and state, the content, then the
 * buttons at the foot.
 */
export function RecordSheet({ trigger, title, description, badge, footer, open, onOpenChange, children }: { trigger?: ReactNode; title: string; description: string; badge?: ReactNode; footer?: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void; children: ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {trigger && <SheetTrigger asChild>{trigger}</SheetTrigger>}
      <SheetContent className="z-101 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader>
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>{title}</SheetTitle>
            {badge}
          </div>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">{children}</div>
        {footer && <SheetFooter className="flex-row justify-end max-sm:*:flex-1">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}
