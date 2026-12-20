# LearnML Authentication Guide

## 1. Authentication Philosophy
- **Frictionless Entry**: Learners can freely explore lessons, visualisers, and coding notebooks as guests without registration.
- **Contextual Value**: Account creation benefits are highlighted contextually (e.g. cross-device sync, saving study notes permanently).
- **Zero Dark Patterns**: No disruptive modal popups on first visit.

## 2. Supported Routes
- `/login`: 50/50 split desktop interface with educational SVG illustration, Google Sign-In, email/password form, password reveal toggle, forgot password link, and "Continue as Guest".
- `/signup`: 50/50 split desktop registration interface with password validation, terms acknowledgement, and instant guest conversion.
- `/forgot-password`: Automated password reset request with client-side feedback.
- `/profile`: Comprehensive student profile with illustrated avatar picker, academic details, and learning stats.
- `/settings`: App settings covering Account, Learning Preferences, Accessibility, and Privacy & Data export.

## 3. Session Restoration & Lifecycle
- `onAuthStateChanged` listener in `AuthContext.tsx` handles seamless session persistence without visual flashes.
- Destination preservation: If an unauthenticated user attempts an action requiring an account, the previous route is stored in `location.state.from` and restored upon login.
- Clean logout: Signs out from Firebase and purges user-scoped cache to prevent data leaks on shared devices.
