import {isMacOrLinuxPlatform, isMacPlatform} from './platform';

const MAC_UA = [
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  'AppleWebKit/537.36 (KHTML, like Gecko)',
  'Chrome/120.0.0.0 Safari/537.36',
].join(' ');

const LINUX_UA = [
  'Mozilla/5.0 (X11; Linux x86_64)',
  'AppleWebKit/537.36 (KHTML, like Gecko)',
  'Chrome/120.0.0.0 Safari/537.36',
].join(' ');

const UBUNTU_LINUX_UA = [
  'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:120.0)',
  'Gecko/20100101 Firefox/120.0',
].join(' ');

const WINDOWS_UA = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  'AppleWebKit/537.36 (KHTML, like Gecko)',
  'Chrome/120.0.0.0 Safari/537.36',
].join(' ');

const CHROME_OS_UA = [
  'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)',
  'AppleWebKit/537.36 (KHTML, like Gecko)',
  'Chrome/120.0.0.0 Safari/537.36',
].join(' ');

const ANDROID_UA = [
  'Mozilla/5.0 (Linux; Android 13; Pixel 7)',
  'AppleWebKit/537.36 (KHTML, like Gecko)',
  'Chrome/120.0.0.0 Mobile Safari/537.36',
].join(' ');

const IPHONE_UA = [
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
  'AppleWebKit/605.1.15 (KHTML, like Gecko)',
  'Version/17.0 Mobile/15E148 Safari/604.1',
].join(' ');

const IPAD_UA = [
  'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)',
  'AppleWebKit/605.1.15 (KHTML, like Gecko)',
  'Version/17.0 Mobile/15E148 Safari/604.1',
].join(' ');

describe('isMacOrLinuxPlatform - userAgentData', () => {
  it('returns true for macOS and Linux platforms', () => {
    expect(isMacOrLinuxPlatform({userAgentData: {platform: 'macOS'}})).toBe(true);
    expect(isMacOrLinuxPlatform({userAgentData: {platform: 'Linux'}})).toBe(true);
  });

  it('returns false for non-macOS/Linux platforms even if UA matches', () => {
    expect(
      isMacOrLinuxPlatform({userAgent: MAC_UA, userAgentData: {platform: 'Windows'}}),
    ).toBe(false);
    expect(
      isMacOrLinuxPlatform({userAgent: LINUX_UA, userAgentData: {platform: 'Chrome OS'}}),
    ).toBe(false);
    expect(
      isMacOrLinuxPlatform({userAgent: LINUX_UA, userAgentData: {platform: 'Android'}}),
    ).toBe(false);
  });

  it('falls back to userAgent when userAgentData.platform is empty', () => {
    expect(
      isMacOrLinuxPlatform({userAgent: MAC_UA, userAgentData: {platform: ''}}),
    ).toBe(true);
    expect(
      isMacOrLinuxPlatform({userAgent: WINDOWS_UA, userAgentData: {platform: ''}}),
    ).toBe(false);
  });
});

describe('isMacOrLinuxPlatform - userAgent fallback', () => {
  it('returns true for macOS, Linux, and Ubuntu Linux user agents', () => {
    expect(isMacOrLinuxPlatform({userAgent: MAC_UA})).toBe(true);
    expect(isMacOrLinuxPlatform({userAgent: LINUX_UA})).toBe(true);
    expect(isMacOrLinuxPlatform({userAgent: UBUNTU_LINUX_UA})).toBe(true);
  });

  it('returns false for Windows, ChromeOS, Android, iOS, and empty UA', () => {
    expect(isMacOrLinuxPlatform({userAgent: WINDOWS_UA})).toBe(false);
    expect(isMacOrLinuxPlatform({userAgent: CHROME_OS_UA})).toBe(false);
    expect(isMacOrLinuxPlatform({userAgent: ANDROID_UA})).toBe(false);
    expect(isMacOrLinuxPlatform({userAgent: IPHONE_UA})).toBe(false);
    expect(isMacOrLinuxPlatform({userAgent: IPAD_UA})).toBe(false);
    expect(isMacOrLinuxPlatform({userAgent: ''})).toBe(false);
    expect(isMacOrLinuxPlatform({})).toBe(false);
  });

  it('uses window.navigator when argument is omitted', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'userAgent');
    Object.defineProperty(window.navigator, 'userAgent', {
      configurable: true,
      get: () => LINUX_UA,
    });
    try {
      expect(isMacOrLinuxPlatform()).toBe(true);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window.navigator, 'userAgent', originalDescriptor);
      }
    }
  });
});

describe('isMacPlatform - userAgentData', () => {
  it('returns true only for macOS platform', () => {
    expect(isMacPlatform({userAgentData: {platform: 'macOS'}})).toBe(true);
    expect(isMacPlatform({userAgentData: {platform: 'Linux'}})).toBe(false);
    expect(isMacPlatform({userAgentData: {platform: 'Windows'}})).toBe(false);
    expect(isMacPlatform({userAgent: MAC_UA, userAgentData: {platform: 'Linux'}})).toBe(false);
  });

  it('falls back to userAgent when userAgentData.platform is empty', () => {
    expect(isMacPlatform({userAgent: MAC_UA, userAgentData: {platform: ''}})).toBe(true);
    expect(isMacPlatform({userAgent: LINUX_UA, userAgentData: {platform: ''}})).toBe(false);
  });
});

describe('isMacPlatform - userAgent fallback', () => {
  it('returns true for macOS user agent and false for others', () => {
    expect(isMacPlatform({userAgent: MAC_UA})).toBe(true);
    expect(isMacPlatform({userAgent: LINUX_UA})).toBe(false);
    expect(isMacPlatform({userAgent: UBUNTU_LINUX_UA})).toBe(false);
    expect(isMacPlatform({userAgent: WINDOWS_UA})).toBe(false);
    expect(isMacPlatform({userAgent: CHROME_OS_UA})).toBe(false);
    expect(isMacPlatform({userAgent: ANDROID_UA})).toBe(false);
    expect(isMacPlatform({userAgent: IPHONE_UA})).toBe(false);
    expect(isMacPlatform({userAgent: IPAD_UA})).toBe(false);
    expect(isMacPlatform({userAgent: ''})).toBe(false);
    expect(isMacPlatform({})).toBe(false);
  });

  it('uses window.navigator when argument is omitted', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'userAgent');
    Object.defineProperty(window.navigator, 'userAgent', {
      configurable: true,
      get: () => MAC_UA,
    });
    try {
      expect(isMacPlatform()).toBe(true);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window.navigator, 'userAgent', originalDescriptor);
      }
    }
  });
});
