import { useRef, useEffect, useState, useCallback } from "react";

export function useDragScroll<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScrollability = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = scrollWidth - clientWidth;
    const absScroll = Math.abs(scrollLeft);
    setCanScrollLeft(absScroll > 8);
    setCanScrollRight(absScroll < maxScroll - 8);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    checkScrollability();
    el.addEventListener("scroll", checkScrollability, { passive: true });
    window.addEventListener("resize", checkScrollability);

    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let hasMoved = false;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      isDown = true;
      hasMoved = false;
      startX = e.pageX - el.offsetLeft;
      scrollLeft = el.scrollLeft;
      setIsDragging(true);
      el.style.scrollBehavior = "auto";
      el.style.userSelect = "none";
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDown) return;
      const x = e.pageX - el.offsetLeft;
      const walk = (x - startX) * 1.5;
      if (Math.abs(walk) > 5) {
        hasMoved = true;
      }
      el.scrollLeft = scrollLeft - walk;
    };

    const onMouseUp = () => {
      if (!isDown) return;
      isDown = false;
      setIsDragging(false);
      el.style.scrollBehavior = "";
      el.style.userSelect = "";

      if (hasMoved) {
        const captureClick = (clickEvent: MouseEvent) => {
          clickEvent.stopPropagation();
          clickEvent.preventDefault();
        };
        window.addEventListener("click", captureClick, { capture: true, once: true });
        setTimeout(() => {
          window.removeEventListener("click", captureClick, { capture: true });
        }, 120);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
        const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
        const atEnd = Math.ceil(el.scrollLeft + el.clientWidth) >= el.scrollWidth - 2 && e.deltaY > 0;
        if (!atStart && !atEnd) {
          e.preventDefault();
          el.scrollBy({
            left: e.deltaY * 1.2,
            behavior: "smooth",
          });
        }
      }
    };

    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    el.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      el.removeEventListener("scroll", checkScrollability);
      window.removeEventListener("resize", checkScrollability);
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [checkScrollability]);

  const scrollByAmount = useCallback((amount: number) => {
    if (ref.current) {
      ref.current.scrollBy({ left: amount, behavior: "smooth" });
    }
  }, []);

  const scrollToPrev = useCallback(() => {
    if (ref.current) {
      const cardWidth = 340;
      ref.current.scrollBy({ left: -cardWidth, behavior: "smooth" });
    }
  }, []);

  const scrollToNext = useCallback(() => {
    if (ref.current) {
      const cardWidth = 340;
      ref.current.scrollBy({ left: cardWidth, behavior: "smooth" });
    }
  }, []);

  return {
    ref,
    isDragging,
    canScrollLeft,
    canScrollRight,
    scrollByAmount,
    scrollToPrev,
    scrollToNext,
  };
}
