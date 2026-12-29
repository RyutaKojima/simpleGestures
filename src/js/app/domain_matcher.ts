const DOMAIN_PATTERN =
  /^(\*\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/;

/**
 * 入力されたドメインまたは URL 文字列を除外パターンとして正規化する。
 * 無効な形式の場合は null を返す。
 */
export const normalizeDomainPattern = (raw: string): string | null => {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return null;
  }

  let candidate = trimmed;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      candidate = new URL(trimmed).hostname.toLowerCase();
    } catch {
      return null;
    }
  }

  return DOMAIN_PATTERN.test(candidate) ? candidate : null;
};

/**
 * 改行区切り文字列または配列から有効な除外ドメイン一覧を重複排除して返す。
 */
export const normalizeDisabledDomains = (raw: unknown): string[] => {
  const entries: unknown[] = typeof raw === 'string'
    ? raw.split(/\r?\n/)
    : Array.isArray(raw)
      ? raw
      : [];

  const result = new Set<string>();
  for (const entry of entries) {
    if (typeof entry !== 'string') {
      continue;
    }
    const normalized = normalizeDomainPattern(entry);
    if (normalized) {
      result.add(normalized);
    }
  }

  return Array.from(result);
};

/**
 * 指定されたホスト名が除外ドメインパターン一覧のいずれかに一致するか判定する。
 */
export const isHostnameDisabled = (
  hostname: string,
  patterns: readonly string[],
): boolean => {
  const normalizedHost = hostname.trim().toLowerCase();
  if (!normalizedHost || patterns.length === 0) {
    return false;
  }

  return patterns.some((pattern) => {
    if (pattern.startsWith('*.')) {
      const suffix = pattern.slice(2);
      return normalizedHost === suffix || normalizedHost.endsWith(`.${suffix}`);
    }
    return normalizedHost === pattern;
  });
};
