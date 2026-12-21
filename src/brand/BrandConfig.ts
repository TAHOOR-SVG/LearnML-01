/**
 * Central Brand Identity & Design System Configuration for Learnbit.
 * Official brand guidelines:
 * - Brand Name: Learnbit
 * - Tagline: Master it, bit by bit.
 * - Mascot: Bitty
 */

export const BRAND_CONFIG = {
  name: 'Learnbit',
  tagline: 'Master it, bit by bit.',
  mascotName: 'Bitty',
  assistantName: 'Ask Bitty',
  academyName: 'Learnbit Academy',
  studioName: 'Learnbit Studio',
  labsName: 'Learnbit Labs',
  certificationsName: 'Learnbit Certifications',
  verifyName: 'Learnbit Verify',
  creatorName: 'Mulla Tahoor Irfan',
  creatorRole: 'Creator & Developer of Learnbit',
  certificateRole: 'Creator & Developer, Learnbit',
  creatorBio: 'Electronics & Computer Science Student',
  colors: {
    electricViolet: '#6842FA',
    electricVioletDeep: '#522EE0',
    electricVioletSoft: '#F1EDFF',
    electricVioletBorder: '#D2C6FC',
    neonLime: '#C1FA48',
    neonLimeHover: '#B3F035',
    neonLimePressed: '#A3E126',
    neonLimeBorder: '#97D21E',
    softLime: '#F3FCDD',
    midnightBlack: '#141329',
    textSecondary: '#363450',
    textMuted: '#5C5A76',
    warmWhite: '#FCFAF6',
    warmWhiteAlt: '#F6F3EC',
    white: '#FFFFFF',
    borderDefault: '#E4E0F0',
    borderStrong: '#CBC4E3',
    success: '#087F5B',
    warning: '#B45309',
    error: '#B91C1C',
  },
  assets: {
    logoFull: '/assets/brand/learnbit-logo-full.png',
    logoHorizontal: '/assets/brand/learnbit-logo-horizontal.png',
    bittyMascot: '/assets/brand/bitty-mascot.png',
    faviconSvg: '/icon.svg',
    faviconPng: '/favicon.png',
    appleTouchIcon: '/apple-touch-icon.png',
    ogImage: '/og-image.png',
  },
} as const;
