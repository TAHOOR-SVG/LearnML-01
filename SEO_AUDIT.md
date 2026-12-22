# Learnbit SEO Audit

## Public Indexable Routes (`public/sitemap.xml`)

Login-gated workspace URLs (`/learn`, `/explore`, `/studio`, `/certificates`) and `noindex` verification URLs (`/verify`) were removed from `public/sitemap.xml`. The sitemap now contains **only** public, indexable `200 OK` routes:

1. `/`
2. `/machine-learning`
3. `/machine-learning-syllabus`
4. `/machine-learning-experiments`
5. `/machine-learning-certification`
6. `/python-for-machine-learning`
7. `/ai-and-machine-learning`
8. `/about`
9. `/privacy`
10. `/terms`

## Metadata & Structured Data (`src/components/SeoHead.tsx`, `src/pages/seo/PublicSeoPages.tsx`)

- Each of the 6 educational guide pages sets a unique `<title>`, `<meta name="description">`, `<link rel="canonical">`, OpenGraph (`og:*`), Twitter (`twitter:*`), and accurate Schema.org JSON-LD (`Course`, `BreadcrumbList`).
- Zero invented ratings, review counts, learner totals, or accreditation claims.
- Desktop footer includes clean internal links to all 6 public guides.

## Technical Verification Files

- `public/robots.txt`: valid (`Allow: /`, `Disallow: /api/`, `Sitemap: https://learnbitofficial.netlify.app/sitemap.xml`).
- `public/google010f1391b082e7a5.html`: preserved verbatim (`google-site-verification: google010f1391b082e7a5.html`).
- `/verify` and `/verify/:verificationId`: explicitly set `<meta name="robots" content="noindex, nofollow, noarchive">`.
