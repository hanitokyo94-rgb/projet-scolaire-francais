import type { Transition } from "framer-motion";

/** Shared easings / springs for the image-generation surface. */
export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
export const SPRING_PRESS: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 22,
  mass: 0.9,
};
