# Admin Content Management

**Route:** `/admin/content` (`AdminContentPage.tsx`)  
**Permissions:** `content.read`, `content.edit`  
**Curriculum Source:** `CURRICULUM_MODULES_META` (`src/learning/curriculum/index.ts`)

## Capabilities

- Browse all official modules and lessons without altering bundled source files.
- Create/edit versioned lesson overrides with `draft`, `published`, and `archived` statuses plus optional `hidden` visibility flag.
- Draft overrides are strictly excluded from `getActiveContentOverrides()` until published.
- Full revision history and one-click rollback via `restoreLessonOverrideVersion()`.
- Gated globally by the `allowContentOverrides` platform control toggle.
