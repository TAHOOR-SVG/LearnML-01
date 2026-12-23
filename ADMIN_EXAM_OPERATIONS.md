# Admin Examination Operations

**Route:** `/admin/examinations` & `/admin/examinations/:attemptId` (`AdminExaminationsPage.tsx`)  
**Permissions:** `examinations.read`, `examinations.manage`

## Implemented Controls

- **KPIs & Attempt Directory:** Summary stats, status tabs, and search across server-recorded exam attempts.
- **Resolve Interrupted Attempt:** Closes stuck/interrupted attempts with mandatory audit reason (`EXAM_ATTEMPT_RESOLVED`).
- **Cooldown Reset:** Audited cooldown reset modal (`EXAM_COOLDOWN_RESET`) updating cooldown metadata and recording actor/reason.
- **Student Enforcement:** `certRouter.ts` checks `settings.maintenanceMode`, `settings.allowExaminations`, and `exam_restriction` before allowing new exam attempts.

## Preserved Integrity

- Production 80% passing threshold, question bank, randomization rules, and answer-key isolation remain unchanged.
- Answer keys are never returned to client bundles or student/admin operational list views.
