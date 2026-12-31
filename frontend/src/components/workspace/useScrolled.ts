import { useEffect, useState } from "react";

/** Whether the page is scrolled past its top. With a forest block opening the page, once that block is behind the menu bar. */
export function useScrolled(path: string) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const hero = document.querySelector("main > .band.full");
      setScrolled(hero ? hero.getBoundingClientRect().bottom < 56 : window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [path]);
  return scrolled;
}
