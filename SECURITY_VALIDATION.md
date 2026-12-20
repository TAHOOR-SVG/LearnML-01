# Security Validation & Firestore Rules Audit

## 1. Zero-Trust Access Control
The Firestore security rules in `firestore.rules` adhere to the **Eight Pillars of Hardened Rules**:
1. **Master Gate**: Default-deny on all paths (`match /{document=**} { allow read, write: if false; }`).
2. **Owner Isolation**: Users are strictly partitioned to `users/{userId}` where `request.auth.uid == userId`.
3. **No Blanket Queries**: Public collection queries (`allow list: if isSignedIn()`) are explicitly disallowed.
4. **Path & ID Poisoning Guards**: Document IDs must pass `isValidId()` regex checks (`^[a-zA-Z0-9_\\-]+$` with size <= 128 bytes).
5. **Payload Size Limits**: String fields are constrained (`displayName.size() <= 128`) to prevent resource exhaustion attacks.
6. **No Admin Privileges via Client**: Self-granting admin roles or custom token claims from the client is structurally impossible.
7. **PII Protection**: User profile data is restricted exclusively to the account owner.

## 2. Security Testing Summary
- Verified that unauthenticated requests cannot read or write to `/users/{userId}`.
- Verified that authenticated users cannot access documents belonging to other user IDs.
- Verified that malicious document IDs (excessive length or injection characters) are rejected.
- Verified that client-side secrets are not exposed in bundles or public repositories.
