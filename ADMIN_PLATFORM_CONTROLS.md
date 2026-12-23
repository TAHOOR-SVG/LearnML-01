# Admin Platform Controls

**Route:** `/admin/platform` (`AdminPlatformControlsPage.tsx`)  
**Permissions:** `system.read`, `system.manage`  
**Public Endpoint:** `GET /api/platform/status` (`src/server/studentRouter.ts`)

## Feature Toggles & Controls

- 10 operational toggles including `maintenanceMode`, `allowExaminations`, `allowCertIssuance`, `allowCorrections`, `allowSupportRequests`, `allowAiTutor`, `allowPracticeGeneration`, `allowMockInterviews`, `allowPythonWorkspace`, and `allowContentOverrides`.
- Maintenance mode message (`maintenanceMessage`) and global platform announcement bar (`announcement`).
- Versioned settings history with rollback via `restorePlatformSettingsVersion()`.

## Server-Side Enforcement & Privacy

- `apiApp.ts` enforces `maintenanceMode`, `allowAiTutor`, `allowPracticeGeneration`, `allowMockInterviews`, and `ai_restriction`.
- `certRouter.ts` enforces `maintenanceMode`, `allowExaminations`, `allowCertIssuance`, `allowCorrections`, `exam_restriction`, and `certificate_restriction`.
- `getPublicPlatformStatus()` projects only public-safe booleans/messages and strips sensitive arrays such as `restrictedAiUids`.
