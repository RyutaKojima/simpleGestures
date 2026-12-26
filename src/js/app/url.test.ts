import { isSafeTabUrl, isSafeUrl, normalizeSafeHttpUrl } from './url';

describe('normalizeSafeHttpUrl', () => {
  it('returns normalized href for http and https URLs', () => {
    expect(normalizeSafeHttpUrl('http://example.com/path')).toBe('http://example.com/path');
    expect(normalizeSafeHttpUrl('https://example.com')).toBe('https://example.com/');
  });

  it('resolves relative URLs when baseUrl is provided', () => {
    expect(normalizeSafeHttpUrl('/next', 'https://example.com/base/')).toBe(
      'https://example.com/next',
    );
  });

  it('rejects unsafe schemes, invalid URLs, and non-string values', () => {
    expect(normalizeSafeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeSafeHttpUrl('data:text/html,hi')).toBeNull();
    expect(normalizeSafeHttpUrl('file:///etc/passwd')).toBeNull();
    expect(normalizeSafeHttpUrl('chrome://extensions/')).toBeNull();
    expect(normalizeSafeHttpUrl('not a url')).toBeNull();
    expect(normalizeSafeHttpUrl('')).toBeNull();
    expect(normalizeSafeHttpUrl(null)).toBeNull();
    expect(normalizeSafeHttpUrl(123)).toBeNull();
  });
});

describe('isSafeUrl and isSafeTabUrl', () => {
  it('validates http/https URLs with isSafeUrl', () => {
    expect(isSafeUrl('https://example.com')).toBe(true);
    expect(isSafeUrl('http://example.com/a')).toBe(true);
    expect(isSafeUrl('chrome://extensions/')).toBe(false);
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl(null)).toBe(false);
  });

  it('validates tab creation URLs with isSafeTabUrl', () => {
    expect(isSafeTabUrl('https://example.com')).toBe(true);
    expect(isSafeTabUrl('http://example.com')).toBe(true);
    expect(isSafeTabUrl('chrome://extensions/')).toBe(true);
    expect(isSafeTabUrl('chrome-extension://abc/page.html')).toBe(true);
    expect(isSafeTabUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeTabUrl('data:text/html,hi')).toBe(false);
    expect(isSafeTabUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeTabUrl('')).toBe(false);
    expect(isSafeTabUrl(null)).toBe(false);
    expect(isSafeTabUrl('http://[invalid')).toBe(false);
  });
});
