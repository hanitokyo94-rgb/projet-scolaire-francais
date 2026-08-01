# Handoff: Shared Animations Extraction (Milestone 1)

## Observation
1. In `client/src/pages/Login/index.tsx`, the `Reveal`, `FadeUp`, and `StaggerGrid` components are defined between lines 23 and 125.
2. They depend on `useRef` from `react` and `motion` & `useInView` from `framer-motion`.
3. They rely on the constant `const EASE = [0.16, 1, 0.3, 1] as const;` defined on line 21.
4. `StaggerGrid` uses `staggerParent` and `staggerChild` objects defined on lines 109-116.
5. The `staggerChild` constant is referenced externally within `Login/index.tsx` at line 1377 (`<motion.div key={col.heading} variants={staggerChild} ...>`).
6. The target directory `client/src/components/ui/animations` does not currently exist.

## Logic Chain
- To extract the animations cleanly, the dependent constants (`EASE`, `staggerParent`, `staggerChild`) must be extracted alongside the components into a new file to maintain encapsulation.
- Since `staggerChild` is explicitly used in `Login/index.tsx` as an animation variant, it must be exported from the new module.
- The `Reveal`, `FadeUp`, and `StaggerGrid` functions must also be exported.
- The implementations in `Login/index.tsx` must be removed and replaced with an import from the new path.

## Caveats
- There is another scroll-based animation wrapper named `IntroPara` on lines 54-76. The milestone explicitly targets only `Reveal`, `FadeUp`, and `StaggerGrid`. I have decided to leave `IntroPara` in `Login/index.tsx` to strictly adhere to the scope.
- `client/src/components/ui/animations` directory will need to be created.

## Conclusion
**Fix Strategy for Implementer:**
1. Create directory `client/src/components/ui/animations`.
2. Create `index.tsx` inside it.
3. Move `EASE`, `staggerParent`, `staggerChild`, `Reveal`, `FadeUp`, and `StaggerGrid` from `client/src/pages/Login/index.tsx` to `client/src/components/ui/animations/index.tsx`.
4. Add imports for `React`, `useRef`, `motion`, and `useInView` at the top of the new file.
5. `export` the components `Reveal`, `FadeUp`, `StaggerGrid`, and the constant `staggerChild`.
6. In `client/src/pages/Login/index.tsx`, import them:
   `import { Reveal, FadeUp, StaggerGrid, staggerChild } from "@/components/ui/animations";`
7. Delete the old definitions (lines 20-52, 78-125) from `Login/index.tsx`.

## Verification Method
- Ensure the dev server compiles without errors.
- Visually inspect the Login page to confirm that the scroll animations, grid items, and reveal effects function normally without throwing any errors in the browser console.
