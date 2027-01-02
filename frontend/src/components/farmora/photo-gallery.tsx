// Photos of a lot as on a shop page: swipe or drag to turn, with arrows and a strip of small pictures.
// A lot without photos shows the drawing of its fruit.
import { useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cropOf, cropTint } from "@/lib/crops";
import { marketApi, useProtectedImage } from "@/lib/supply/api";
import type { Evidence } from "@/lib/supply/types";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { CropArt } from "./crop-art";

export function PhotoGallery({ lotCode, product, name, photos, className, pathOf }: { lotCode: string; /** English name, to pick the drawing. */ product: string; name: string; photos: Evidence[]; className?: string; /** Where a photo is read when it is not on the market: the owner's own lot. */ pathOf?: (photo: Evidence) => string }) {
  const path = pathOf ?? ((photo: Evidence) => marketApi.evidencePath(lotCode, photo.id));
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; index: number } | null>(null);
  const [index, setIndex] = useState(0);
  const slides: (Evidence | undefined)[] = photos.length ? photos : [undefined];
  const many = slides.length > 1;

  const go = (next: number) => {
    const box = track.current!;
    box.scrollTo({ left: Math.min(slides.length - 1, Math.max(0, next)) * box.clientWidth, behavior: "smooth" });
  };
  // Touch already swipes in the browser; only dragging with the mouse is added here.
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (!many || event.pointerType !== "mouse" || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.style.scrollSnapType = "none";
    drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, index };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current) event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const box = event.currentTarget;
    const moved = drag.current.x - event.clientX;
    go(drag.current.index + (Math.abs(moved) > 40 ? Math.sign(moved) : 0));
    drag.current = null;
    // Snapping comes back after the slide has stopped; earlier, the picture jumps.
    setTimeout(() => {
      if (!drag.current) box.style.scrollSnapType = "";
    }, 500);
  };

  return (
    <div role="group" aria-label={t("buyer.marketLot.photosOf", { name })} className={className}>
      <div className="relative">
        <div
          ref={track}
          tabIndex={many ? 0 : undefined}
          onScroll={(event) => setIndex(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          className={cn("flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50", many && "cursor-grab select-none active:cursor-grabbing")}
        >
          {slides.map((photo, at) => (
            <div key={photo?.id ?? at} className="aspect-square w-full shrink-0 snap-center max-sm:aspect-4/3">
              <Slide path={path} product={product} name={name} photo={photo} />
            </div>
          ))}
        </div>
        {many && (
          <>
            <Arrow label={t("buyer.marketLot.previousPhoto")} side="left-2" disabled={index === 0} onClick={() => go(index - 1)} icon={ChevronLeft} />
            <Arrow label={t("buyer.marketLot.nextPhoto")} side="right-2" disabled={index === slides.length - 1} onClick={() => go(index + 1)} icon={ChevronRight} />
            <span role="status" aria-label={t("buyer.marketLot.photoOfTotal", { index: index + 1, total: slides.length })} className="tabular pointer-events-none absolute right-2 bottom-2 rounded-md bg-foreground/70 px-2 py-0.5 text-xs font-medium text-background">{index + 1}/{slides.length}</span>
          </>
        )}
      </div>
      {many && (
        <div className="mt-2 flex gap-2 overflow-x-auto p-0.5">
          {slides.map((photo, at) => (
            <button key={photo?.id ?? at} type="button" aria-label={t("buyer.marketLot.showPhoto", { index: at + 1 })} aria-current={at === index} onClick={() => go(at)} className={cn("size-14 shrink-0 overflow-hidden rounded-md opacity-70 ring-1 ring-border outline-none hover:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50", at === index && "opacity-100 ring-2 ring-primary")}>
              <Slide path={path} product={product} name={name} photo={photo} small />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Slide({ path, product, name, photo, small }: { path: (photo: Evidence) => string; product: string; name: string; photo?: Evidence; small?: boolean }) {
  const url = useProtectedImage(photo?.contentType.startsWith("image/") ? path(photo) : null);
  if (url) return <img src={url} alt={small ? "" : photo!.description ?? name} draggable={false} className="size-full object-cover" />;
  const crop = cropOf(product);
  return (
    <div className="relative size-full" style={cropTint(crop, 24)}>
      <CropArt crop={crop} className="absolute inset-0 m-auto size-4/5" />
    </div>
  );
}

function Arrow({ label, side, disabled, onClick, icon: Icon }: { label: string; side: string; disabled: boolean; onClick: () => void; icon: typeof ChevronLeft }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={cn("absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-card/90 text-foreground shadow-sm outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-0", side)}>
      <Icon className="size-5" />
    </button>
  );
}
