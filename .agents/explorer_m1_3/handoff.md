# Handoff Report: Milestone 1 - Extract Animations

## Observation
- `client/src/pages/Login/index.tsx` contains the definition for several animation components and constants between lines 20 and 125:
  - `EASE` (lines 20-21)
  - `Reveal` (lines 23-52)
  - `FadeUp` (lines 78-106)
  - `staggerParent`, `staggerChild`, `StaggerGrid` (lines 108-125)
- All of these depend on `react` (`useRef`) and `framer-motion` (`motion`, `useInView`).
- `staggerChild` is used in `client/src/pages/Login/index.tsx` on line 1377 (`<motion.div key={col.heading} variants={staggerChild}...>`). Therefore, `staggerChild` must be exported alongside `StaggerGrid`.

## Logic Chain
1. The SCOPE.md requires extracting `Reveal`, `FadeUp`, `StaggerGrid` into `components/ui/animations/`.
2. Since these components share the `EASE` constant and `framer-motion` imports, it makes sense to group them into an `index.tsx` file inside `client/src/components/ui/animations/` or as separate files exported via an `index.ts`.
3. The `staggerChild` variant is actively used by children inside the `StaggerGrid` component on the Login page. Thus, we must extract and export `staggerChild` (and probably `staggerParent` to keep variants together) from the new animation module.

## Caveats
- `IntroPara` (lines 54-76) is also a scroll-animation component in `Login/index.tsx`, but it was not specifically requested in SCOPE.md. We leave it in `Login/index.tsx` for now, or the implementer could optionally extract it.

## Conclusion
**Fix Strategy**:
1. **Create** `client/src/components/ui/animations/index.tsx` (or separate files).
2. **Move** `EASE`, `Reveal`, `FadeUp`, `staggerParent`, `staggerChild`, `StaggerGrid` from `client/src/pages/Login/index.tsx` to the new `animations` directory.
3. **Export** `Reveal`, `FadeUp`, `StaggerGrid`, and `staggerChild` from the `animations` module.
4. **Remove** the corresponding lines (20-125) from `client/src/pages/Login/index.tsx`.
5. **Update** `client/src/pages/Login/index.tsx` to import `Reveal`, `FadeUp`, `StaggerGrid`, and `staggerChild` from `@/components/ui/animations`.

## Verification Method
- Ensure the app builds (`npm run build`).
- Verify the Login page visually loads and animations still function as before.
- Check that there are no unresolved import errors for `staggerChild` or the animation components in `Login/index.tsx`.
