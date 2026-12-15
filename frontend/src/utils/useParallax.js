import { useEffect } from "react";

/** Publishes scroll position as --scroll on the element, for gentle parallax. */
export default function useParallax(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      el.style.setProperty("--scroll", String(Math.round(window.scrollY)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // The app sizes #root to the viewport, so scrolling may happen on either.
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}
