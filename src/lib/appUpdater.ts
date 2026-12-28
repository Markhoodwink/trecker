export const GITHUB_REPO = 'Markhoodwink/trecker';
export const GITHUB_RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const GITHUB_RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases/latest`;

export interface AppUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  publishedAt: string | null;
  notes: string;
  apkName: string | null;
  apkSizeBytes: number | null;
  downloadUrl: string | null;
}

export type AppUpdateCheckResult =
  | { ok: true; info: AppUpdateInfo }
  | { ok: false; error: string };

interface GitHubReleaseAsset {
  name?: unknown;
  browser_download_url?: unknown;
  size?: unknown;
}

interface GitHubReleasePayload {
  tag_name?: unknown;
  html_url?: unknown;
  published_at?: unknown;
  body?: unknown;
  assets?: unknown;
}

function parseSemverParts(version: string): [number, number, number] {
  const cleaned = version.trim().replace(/^v/i, '').split('-')[0] ?? '';
  const segments = cleaned.split('.').map((part) => {
    const n = Number.parseInt(part, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return [segments[0] ?? 0, segments[1] ?? 0, segments[2] ?? 0];
}

/**
 * Сравнивает две semver-версии (например, 'v1.6.0' и '1.5.2').
 * Возвращает > 0, если left новее right; < 0, если старше; 0, если равны.
 */
export function compareSemver(left: string, right: string): number {
  const a = parseSemverParts(left);
  const b = parseSemverParts(right);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) {
      return a[i] - b[i];
    }
  }
  return 0;
}

export function formatBytesRu(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toFixed(1).replace('.', ',')} МБ`;
  }
  const kb = Math.round(bytes / 1024);
  return `${kb} КБ`;
}

export async function checkForGitHubUpdate(
  currentVersion: string,
  fetchImpl?: typeof fetch,
): Promise<AppUpdateCheckResult> {
  const fetchFn = fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return { ok: false, error: 'Сетевые запросы недоступны в этом окружении.' };
  }

  try {
    const response = await fetchFn(GITHUB_RELEASES_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
    });

    if (response.status === 404) {
      return { ok: false, error: 'На GitHub пока нет опубликованных релизов.' };
    }
    if (response.status === 403 || response.status === 429) {
      return { ok: false, error: 'Превышен лимит запросов GitHub. Попробуй чуть позже.' };
    }
    if (!response.ok) {
      return { ok: false, error: `Не удалось проверить обновления (код ${response.status}).` };
    }

    const data = (await response.json()) as GitHubReleasePayload;
    const rawTag = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    const latestVersion = rawTag.replace(/^v/i, '');
    if (!latestVersion) {
      return { ok: false, error: 'GitHub вернул релиз без номера версии.' };
    }

    const assets = Array.isArray(data.assets) ? (data.assets as GitHubReleaseAsset[]) : [];
    const apkAsset = assets.find(
      (asset) =>
        typeof asset?.name === 'string' &&
        asset.name.toLowerCase().endsWith('.apk') &&
        typeof asset.browser_download_url === 'string' &&
        asset.browser_download_url.startsWith('https://'),
    );

    const releaseUrl =
      typeof data.html_url === 'string' && data.html_url.startsWith('https://')
        ? data.html_url
        : GITHUB_RELEASES_PAGE_URL;

    return {
      ok: true,
      info: {
        currentVersion,
        latestVersion,
        hasUpdate: compareSemver(latestVersion, currentVersion) > 0,
        releaseUrl,
        publishedAt: typeof data.published_at === 'string' ? data.published_at : null,
        notes: typeof data.body === 'string' ? data.body.trim() : '',
        apkName: typeof apkAsset?.name === 'string' ? apkAsset.name : null,
        apkSizeBytes: typeof apkAsset?.size === 'number' ? apkAsset.size : null,
        downloadUrl:
          typeof apkAsset?.browser_download_url === 'string'
            ? apkAsset.browser_download_url
            : null,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Нет связи с GitHub. Проверь интернет и попробуй ещё раз.',
    };
  }
}

export function triggerApkDownload(url: string, fileName?: string | null): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  if (fileName) anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export async function triggerWebAppRefresh(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.update()));
    }
  } catch {
    // Игнорируем ошибку обновления SW перед перезагрузкой
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}
