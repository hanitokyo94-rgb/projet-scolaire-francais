# Explorer Findings Synthesis

## Consensus
- Extract `EASE`, `Reveal`, `FadeUp`, `staggerParent`, `staggerChild`, and `StaggerGrid` from `client/src/pages/Login/index.tsx` (roughly lines 20-125).
- Place them in `client/src/components/ui/animations/index.tsx`.
- Export `Reveal`, `FadeUp`, `StaggerGrid`, and `staggerChild` from the new module.
- Update `client/src/pages/Login/index.tsx` to import these from `@/components/ui/animations`.
- Do NOT extract `IntroPara` as it is out of scope.

## Constraints
- Ensure strict encapsulation.
- Verify imports and ensure `client/src/pages/Login/index.tsx` builds correctly.
- Add imports for `React` (`useRef`) and `framer-motion` (`motion`, `useInView`) in the new file.
