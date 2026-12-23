# Learnbit Admin Panel — Setup Guide

## Required Environment Variables (Server-Side Only)
Do **not** commit secrets or expose these with a `VITE_` prefix.

| Variable | Required | Purpose |
|---|---|---|
| `LEARNBIT_SUPER_ADMIN_UID` | **Yes** | Firebase Auth UID of the bootstrap Super Admin. Without this (and without any active membership record), admin access returns `503 admin_config_unavailable`. |
| `LEARNBIT_SUPER_ADMIN_EMAIL` | Optional | Informational reference paired with bootstrap UID when creating the initial membership record. Never used alone to grant access. |

## Existing Variables Preserved
- Existing Firebase project (`quadratic-expanse-z3zd3`) and named Firestore database (`ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`) remain unchanged.
- Existing Netlify Blobs configuration for permanent certification records remains unchanged.

## First-Time Bootstrap Procedure
1. Sign in once on Learnbit using the owner's **verified** Firebase Auth account (Email/Password with verified email or Google Sign-In).
2. Copy that account's Firebase Auth **UID**.
3. Set `LEARNBIT_SUPER_ADMIN_UID=<uid>` in the server/Netlify environment variables.
4. Redeploy (manual action by project owner — not executed during Phase 01).
5. Visit `/admin/login` and sign in with that verified account.

## Optional GCP IAM Roles (For Full Server-Side Discovery)
`verifyIdToken()` and Identity Toolkit lookup work without service account keys. However, server-side listing of all Auth accounts and reading all users' Firestore progress documents require GCP IAM permissions on the runtime identity:
- `roles/firebaseauth.viewer` — enables Firebase Auth `listUsers()` discovery in `/admin/users`.
- `roles/datastore.viewer` — enables server-wide Firestore lesson progress and module completion aggregation on `/admin/dashboard`.

When those roles are absent, the Admin Panel **never fabricates numbers**:
- Dashboard KPIs distinguish `0` from `null` (`available: false`) with an explanatory reason.
- `/admin/users` displays honest `discoveryStatus` (`firebaseAuthListAvailable: false`).
- `/admin/system` reports `CONFIGURATION_REQUIRED` where appropriate.

## Firestore Rules & Indexes (Not Deployed)
`firestore.rules` and `firestore.indexes.json` have been updated and validated locally (`npx eslint firestore.rules`). Deploy manually only when ready:
```bash
firebase deploy --only firestore:rules,firestore:indexes --project quadratic-expanse-z3zd3
```
