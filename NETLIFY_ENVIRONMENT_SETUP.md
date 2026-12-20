# Netlify Environment Variables & Build Configuration

## 1. Build Settings
- **Base directory**: `/` (root)
- **Build command**: `npm run build`
- **Publish directory**: `dist`
- **Node Version**: `22.x`

## 2. Environment Variables Configuration
In the Netlify Site Dashboard under **Site configuration > Environment variables**, add:
- `VITE_FIREBASE_API_KEY`: Firebase web API key.
- `VITE_FIREBASE_AUTH_DOMAIN`: Firebase auth domain (`*.firebaseapp.com`).
- `VITE_FIREBASE_PROJECT_ID`: Cloud project ID (`quadratic-expanse-z3zd3`).
- `VITE_FIREBASE_DATABASE_ID`: Custom Firestore database ID (`ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`).
- `VITE_FIREBASE_STORAGE_BUCKET`: Firebase storage bucket.
- `VITE_FIREBASE_MESSAGING_SENDER_ID`: Cloud messaging sender ID.
- `VITE_FIREBASE_APP_ID`: Web application ID.

## 3. SPA Routing Compatibility
Netlify redirect rules are declared in `public/_redirects` and `netlify.toml`:
```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```
This ensures direct navigation to `/login`, `/signup`, `/profile`, `/settings`, `/progress`, and nested routes works without 404 errors.
