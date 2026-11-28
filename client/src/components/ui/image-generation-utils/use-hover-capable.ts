import { useEffect, useState } from "react";

/**
 * True only on devices with a real hover-capable fine pointer (desktop
 * mice / trackpads). Used to gate pointer-following effects so touch
 * devices don't get a stuck "hover" position.
 */
export function useHoverCapable(): boolean {
  const [capable, setCapable] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCapable(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return capable;
}
