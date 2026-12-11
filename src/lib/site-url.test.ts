import { describe, expect, it } from 'vitest';
import { DEFAULT_SITE_URL, resolveSiteUrl } from './site-url';

describe('resolveSiteUrl', () => {
  it('prefers NEXT_PUBLIC_SITE_URL over VERCEL_PROJECT_PRODUCTION_URL and strips trailing slash', () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: 'https://padel.example.com/',
        VERCEL_PROJECT_PRODUCTION_URL: 'christmas-padel.vercel.app',
      }),
    ).toBe('https://padel.example.com');
  });

  it('prefixes https:// when VERCEL_PROJECT_PRODUCTION_URL omits protocol', () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: '',
        VERCEL_PROJECT_PRODUCTION_URL: 'christmas-padel-2026.vercel.app',
      }),
    ).toBe('https://christmas-padel-2026.vercel.app');
  });

  it('prefixes https:// when NEXT_PUBLIC_SITE_URL omits protocol', () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: 'custom-padel.example.org/events',
      }),
    ).toBe('https://custom-padel.example.org');
  });

  it('falls back to DEFAULT_SITE_URL when environment variables are empty or missing', () => {
    expect(resolveSiteUrl({})).toBe(DEFAULT_SITE_URL);
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: '   ',
        VERCEL_PROJECT_PRODUCTION_URL: '   ',
      }),
    ).toBe(DEFAULT_SITE_URL);
  });

  it('falls back gracefully when a configured URL is malformed', () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: 'https://[invalid-host',
        VERCEL_PROJECT_PRODUCTION_URL: 'prod-padel.vercel.app',
      }),
    ).toBe('https://prod-padel.vercel.app');

    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: 'https://[invalid-host',
        VERCEL_PROJECT_PRODUCTION_URL: 'not a valid url at all',
      }),
    ).toBe(DEFAULT_SITE_URL);
  });
});
