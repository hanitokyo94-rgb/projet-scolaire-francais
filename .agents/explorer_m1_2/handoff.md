# Handoff: Extraction of Shared Animations

## 1. Observation
- `Reveal`, `FadeUp`, and `StaggerGrid` components are defined at the top of `client/src/pages/Login/index.tsx` (lines 24-52, 79-106, 108-125).
- All three components depend on:
  - React's `useRef`
  - Framer Motion's `motion` and `useInView`
  - A local constant `const EASE = [0.16, 1, 0.3, 1] as const;` defined at line 21.
- `StaggerGrid` is accompanied by two variants `staggerParent` and `staggerChild` (lines 109-116).
- `staggerChild` is explicitly used by the child elements of `StaggerGrid` within the `Login/index.tsx` file (e.g., at line 1377: `variants={staggerChild}`).
- The target destination `client/src/components/ui/animations/` does not currently exist.

## 2. Logic Chain
- To extract the animations as requested in Milestone 1, we must move their declarations from `Login/index.tsx` to a new shared location.
- Because `EASE`, `staggerParent`, and `staggerChild` are dependencies for these components and for their consuming elements, they must be moved and exported along with the components.
- The implementations are self-contained and only rely on `framer-motion` and `react`, making them easy to isolate into a single new file (e.g., `animations/index.tsx`).
- `Login/index.tsx` will need its imports updated to pull these components and constants from the new location.

## 3. Caveats
- There is another animation component in `Login/index.tsx` named `IntroPara` (lines 54-76). It was not listed in the milestone scope for extraction. The strategy leaves it in `Login/index.tsx`.

## 4. Conclusion
Create a new directory `client/src/components/ui/animations/` with an `index.tsx` file containing the extracted components. 

**Fix Strategy:**
1. Create `client/src/components/ui/animations/index.tsx`.
2. Move the `EASE` constant, `staggerParent`, `staggerChild` objects, and the `Reveal`, `FadeUp`, `StaggerGrid` components from `client/src/pages/Login/index.tsx` into the new file.
3. Export all of them (`export const EASE`, `export function Reveal`, etc.).
4. Add the required imports to the new file:
   ```tsx
   import { useRef } from "react";
   import { motion, useInView } from "framer-motion";
   ```
5. In `client/src/pages/Login/index.tsx`, delete the extracted code (lines 20-125) and add an import statement:
   ```tsx
   import { Reveal, FadeUp, StaggerGrid, staggerChild } from "@/components/ui/animations";
   ```

## 5. Verification Method
- Ensure the project compiles by running the build/lint command (e.g., `npm run build` or `npm run typecheck` if available).
- Visually verify the Login page loads and animations trigger on scroll without errors in the console.
