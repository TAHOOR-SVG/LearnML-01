# Netlify Rollback & Incident Recovery Guide

## 1. Instant Netlify Deploy Rollback (Zero Data Loss)
Because Learnbit certification and admin operational records reside in site-wide `@netlify/blobs` (`getStore()`), rolling back a deployment does **not** erase issued certificates, support tickets, or admin records:
1. Open **Netlify Dashboard -> Site (`learnbitofficial`) -> Deploys**.
2. Select the last known healthy production deploy prior to the release.
3. Click **Publish deploy** to restore both static frontend (`dist/`) and Netlify Function bundle (`netlify/functions/tutor.ts`) instantaneously.

## 2. GitHub Repository Revert
If reverting in source control:
```bash
git log --oneline -n 5
git revert <commit_sha>
```
Push only after running `npm run lint && npm test && npm run build`.

## 3. Emergency Runtime Mitigations Without Redeploying
- **Pause AI / Registration / Exams Immediately**: Use `/admin/platform` -> **Platform Controls** to toggle `maintenanceMode`, `allowAiTutor`, `allowRegistrations`, or `allowExaminations` (stored immediately in Netlify Blobs and enforced server-side).
- **Disable AI via Env Var**: Set `AI_ENABLED=false` in Netlify Site Settings -> Environment Variables and trigger a deploy clear cache if needed.
- **Revoke Compromised Admin Member**: Open `/admin/team` as `SUPER_ADMIN` and revoke or suspend the member immediately (logged in immutable `adminAuditEvents`).

## 4. Database / Rules Rollback
- Firestore rules changes are versioned in Firebase Console (**Firestore Database -> Rules -> History**). Previous rulesets can be restored in one click without redeploying the Netlify web app.
