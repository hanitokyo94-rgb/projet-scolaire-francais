# Milestone 3 Redistributed Worker Scope: admin-billing.routes.ts

## Consensus Strategy
Extract `admin-billing.routes.ts` into standard layers.
1. **Controller Layer (`server/controllers/admin-billing.controller.ts`)**
2. **Service Layer (`server/services/admin-billing.service.ts`)**
3. **Route Layer (`server/routes/admin-billing.routes.ts`)**: Keep only route bindings.

## Worker Instructions
- You ONLY need to refactor `admin-billing.routes.ts`.
- The user is AFK, so `run_command` will timeout. You MUST use IDE edit APIs (`write_to_file`, `replace_file_content`, `multi_replace_file_content`) to do the refactoring manually. Take it step by step. Do NOT rely on node scripts.
- Since you can't run `tsc`, do your best to maintain strict types based on the original file.

MANDATORY INTEGRITY WARNING
> DO NOT CHEAT. All implementations must be genuine. DO NOT
> hardcode test results, create dummy/facade implementations, or
> circumvent the intended task. A Forensic Auditor will independently
> verify your work. Integrity violations WILL be detected and your
> work WILL be rejected.
