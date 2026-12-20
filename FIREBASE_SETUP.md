# Firebase Setup Guide for LearnML

## 1. Overview
LearnML integrates Firebase Authentication and Cloud Firestore for student identity, progress persistence, and cross-device continuity, while providing full offline and guest mode support.

## 2. Connected Project Credentials
- **Firebase Project ID**: `quadratic-expanse-z3zd3`
- **Database ID**: `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`
- **Configuration file**: `firebase-applet-config.json` in root.

## 3. Local Development & Netlify Setup
1. Clone the repository and install dependencies with `npm ci`.
2. Ensure `firebase-applet-config.json` exists in the project root or copy values into `.env`:
   ```env
   VITE_FIREBASE_API_KEY=AIzaSy...
   VITE_FIREBASE_AUTH_DOMAIN=quadratic-expanse-z3zd3.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=quadratic-expanse-z3zd3
   VITE_FIREBASE_DATABASE_ID=ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006
   VITE_FIREBASE_STORAGE_BUCKET=quadratic-expanse-z3zd3.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=223106301003
   VITE_FIREBASE_APP_ID=1:223106301003:web:f41c0da13fcc3617cfe1ce
   ```
3. Run `npm run dev` to launch the local Vite development server on port 3000.
4. Run `npm test` to verify all 94 automated unit tests.
5. Build for production with `npm run build`.
