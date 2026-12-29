import {
  isHostnameDisabled,
  normalizeDisabledDomains,
  normalizeDomainPattern,
} from './domain_matcher';

describe('normalizeDomainPattern', () => {
  it('normalizes valid plain domains, wildcards, and URLs', () => {
    expect(normalizeDomainPattern('  Example.COM ')).toBe('example.com');
    expect(normalizeDomainPattern('*.Example.Org')).toBe('*.example.org');
    expect(normalizeDomainPattern('https://Sub.Example.com/path?a=1')).toBe('sub.example.com');
    expect(normalizeDomainPattern('http://localhost:3000/test')).toBe('localhost');
  });

  it('returns null for empty or invalid patterns', () => {
    expect(normalizeDomainPattern('')).toBeNull();
    expect(normalizeDomainPattern('   ')).toBeNull();
    expect(normalizeDomainPattern('http://[invalid')).toBeNull();
    expect(normalizeDomainPattern('example.com/path')).toBeNull();
    expect(normalizeDomainPattern('*.*.example.com')).toBeNull();
    expect(normalizeDomainPattern('-bad.example.com')).toBeNull();
    expect(normalizeDomainPattern('javascript:alert(1)')).toBeNull();
  });
});

describe('normalizeDisabledDomains', () => {
  it('parses newline strings and arrays while deduplicating and filtering invalid items', () => {
    expect(
      normalizeDisabledDomains('Example.com\n\n*.foo.org\nexample.com\ninvalid domain'),
    ).toEqual([
      'example.com',
      '*.foo.org',
    ]);
    expect(normalizeDisabledDomains(['https://a.example.com/x', 123, null, 'a.example.com']))
      .toEqual(['a.example.com']);
    expect(normalizeDisabledDomains(null)).toEqual([]);
    expect(normalizeDisabledDomains(42)).toEqual([]);
  });
});

describe('isHostnameDisabled', () => {
  it('matches exact hostnames and wildcard subdomains without false positives', () => {
    expect(isHostnameDisabled('example.com', ['example.com'])).toBe(true);
    expect(isHostnameDisabled('EXAMPLE.COM', ['example.com'])).toBe(true);
    expect(isHostnameDisabled('sub.example.com', ['example.com'])).toBe(false);

    expect(isHostnameDisabled('example.org', ['*.example.org'])).toBe(true);
    expect(isHostnameDisabled('a.b.example.org', ['*.example.org'])).toBe(true);
    expect(isHostnameDisabled('not-example.org', ['*.example.org'])).toBe(false);

    expect(isHostnameDisabled('', ['example.com'])).toBe(false);
    expect(isHostnameDisabled('example.com', [])).toBe(false);
  });
});
