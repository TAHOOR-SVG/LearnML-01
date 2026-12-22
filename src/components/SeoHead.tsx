import { useEffect } from 'react';

export interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath: string;
  ogType?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const SITE_ORIGIN = 'https://learnbitofficial.netlify.app';
const SITE_NAME = 'Learnbit';
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/assets/brand/learnbit-logo-horizontal.png`;

function upsertMeta(attr: 'name' | 'property', key: string, content: string): () => void {
  const selector = `meta[${attr}="${key}"]`;
  const existing = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (existing) {
    const prev = existing.content;
    existing.content = content;
    return () => {
      existing.content = prev;
    };
  }
  const el = document.createElement('meta');
  el.setAttribute(attr, key);
  el.content = content;
  document.head.appendChild(el);
  return () => el.remove();
}

function upsertCanonical(href: string): () => void {
  const existing = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (existing) {
    const prev = existing.href;
    existing.href = href;
    return () => {
      existing.href = prev;
    };
  }
  const el = document.createElement('link');
  el.rel = 'canonical';
  el.href = href;
  document.head.appendChild(el);
  return () => el.remove();
}

export function SeoHead({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  jsonLd,
}: SeoHeadProps) {
  useEffect(() => {
    const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const canonicalUrl = `${SITE_ORIGIN}${cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '')}`;
    const prevTitle = document.title;
    document.title = title;

    const cleanups: Array<() => void> = [
      upsertMeta('name', 'description', description),
      upsertMeta('property', 'og:type', ogType),
      upsertMeta('property', 'og:site_name', SITE_NAME),
      upsertMeta('property', 'og:title', title),
      upsertMeta('property', 'og:description', description),
      upsertMeta('property', 'og:url', canonicalUrl),
      upsertMeta('property', 'og:image', DEFAULT_OG_IMAGE),
      upsertMeta('name', 'twitter:card', 'summary_large_image'),
      upsertMeta('name', 'twitter:title', title),
      upsertMeta('name', 'twitter:description', description),
      upsertMeta('name', 'twitter:image', DEFAULT_OG_IMAGE),
      upsertCanonical(canonicalUrl),
    ];

    let scriptEl: HTMLScriptElement | null = null;
    if (jsonLd) {
      scriptEl = document.createElement('script');
      scriptEl.type = 'application/ld+json';
      scriptEl.dataset.learnbitSeo = 'true';
      scriptEl.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(scriptEl);
    }

    return () => {
      document.title = prevTitle;
      for (const fn of cleanups) fn();
      scriptEl?.remove();
    };
  }, [title, description, canonicalPath, ogType, jsonLd]);

  return null;
}
