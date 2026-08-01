# E2E Test Infra: Dorx Discord Bot

## Test Philosophy
- Opaque-box, requirement-driven. No dependency on implementation design.
- Methodology: Category-Partition + BVA + Pairwise + Workload Testing.

## Feature Inventory
| # | Feature | Source (requirement) | Tier 1 | Tier 2 | Tier 3 |
|---|---------|---------------------|:------:|:------:|:------:|
| 1 | Centralized API Response Format | ORIGINAL_REQUEST R1/Acceptance | 5      | 5      | ✓      |
| 2 | IPC Config Propagation to Bot   | ORIGINAL_REQUEST R1/Acceptance | 5      | 5      | ✓      |
| 3 | Translation/i18n loading (ar/en/fr)| ORIGINAL_REQUEST R4/Acceptance | 5      | 5      | ✓      |
| 4 | Admin Panel Real Live Data UI   | ORIGINAL_REQUEST R5/Acceptance | 5      | 5      | ✓      |
| 5 | Admin Panel Form Settings Persist| ORIGINAL_REQUEST R5/Acceptance | 5      | 5      | ✓      |
| 6 | Theme Consistency (Dark theme)  | ORIGINAL_REQUEST R2/Acceptance | 5      | 5      | ✓      |
| 7 | Dashboard Page Render           | ORIGINAL_REQUEST R3/R5         | 5      | 5      | ✓      |

## Test Architecture
- Test runner: vitest (`npx vitest run`)
- Test case format: Vitest test files written in TypeScript (`tests/e2e/**/*.test.ts`)
- Directory layout:
  - `tests/e2e/tier1-features/`
  - `tests/e2e/tier2-boundaries/`
  - `tests/e2e/tier3-cross-feature/`
  - `tests/e2e/tier4-workloads/`

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| 1 | Admin changes bot setting, checks dashboard config | F2, F5 | Medium |
| 2 | User switches language, checks dashboard translation | F3, F7 | Medium |
| 3 | Admin navigates dashboard viewing live data | F4, F7, F6 | Medium |

## Coverage Thresholds
- Tier 1: ≥5 per feature
- Tier 2: ≥5 per feature (where boundaries exist)
- Tier 3: pairwise coverage of major feature interactions
- Tier 4: ≥5 realistic application scenarios
