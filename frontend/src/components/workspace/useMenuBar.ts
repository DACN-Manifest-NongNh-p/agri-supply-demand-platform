import { useLayoutEffect, useRef, useState } from "react";

/** Movement up to this many pixels does not count as scrolling. */
const STILL = 4;

/** State of the menu bar at the current scroll position, worked out again when the path changes. */
export function useMenuBar(path: string) {
  const bar = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const [merged, setMerged] = useState(false);
  useLayoutEffect(() => {
    let last = 0;
    const update = () => {
      // One notch of the wheel down leaves only the F; one notch up, or the top of the page, brings the name back.
      const y = Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight));
      if (y <= STILL) setCompact(false);
      else if (Math.abs(y - last) > STILL) setCompact(y > last);
      if (y <= STILL || Math.abs(y - last) > STILL) last = y;
      // Whether the photo that opens the page is behind the bar.
      const top = bar.current?.getBoundingClientRect();
      const photo = document.querySelector("[data-under-bar]")?.getBoundingClientRect();
      setMerged(!!top && !!photo && photo.top <= top.top + 1 && photo.bottom > top.bottom);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // The photo may only appear once the page has its data.
    const size = new ResizeObserver(update);
    size.observe(document.body);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      size.disconnect();
    };
  }, [path]);
  return { bar, compact, merged };
}
