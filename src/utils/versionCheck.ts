export interface UpdateInfo {
  latestVersion: string;
  url: string;
}

const GITHUB_RELEASE_API = 'https://api.github.com/repos/avn3r90/pudlo3d/releases/latest';
const GITHUB_RAW_PKG = 'https://raw.githubusercontent.com/avn3r90/pudlo3d/main/package.json';
const GITHUB_RELEASES_URL = 'https://github.com/avn3r90/pudlo3d/releases';
const CACHE_TTL_MS = 15 * 60 * 1000;

function normalizeVersion(v: string): string {
  return v.trim().replace(/^v/i, '');
}

export function compareSemver(a: string, b: string): number {
  const pa = normalizeVersion(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersion(b).split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export async function checkLatestGitHubVersion(currentVersion: string): Promise<UpdateInfo | null> {
  const cacheKey = `pudlo3d:gh_ver:${normalizeVersion(currentVersion)}`;
  try {
    const cachedRaw = sessionStorage.getItem(cacheKey);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as { ts: number; data: UpdateInfo | null };
      if (Date.now() - cached.ts < CACHE_TTL_MS) {
        return cached.data;
      }
    }
  } catch {
    // ignore storage errors
  }

  let result: UpdateInfo | null = null;
  try {
    const res = await fetch(GITHUB_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (res.ok) {
      const json = (await res.json()) as { tag_name?: string; html_url?: string };
      if (json.tag_name) {
        const latest = normalizeVersion(json.tag_name);
        if (compareSemver(latest, currentVersion) > 0) {
          result = {
            latestVersion: latest,
            url: json.html_url || GITHUB_RELEASES_URL,
          };
        }
      }
    } else {
      const rawRes = await fetch(GITHUB_RAW_PKG);
      if (rawRes.ok) {
        const pkg = (await rawRes.json()) as { version?: string };
        if (pkg.version) {
          const latest = normalizeVersion(pkg.version);
          if (compareSemver(latest, currentVersion) > 0) {
            result = {
              latestVersion: latest,
              url: GITHUB_RELEASES_URL,
            };
          }
        }
      }
    }
  } catch {
    return null;
  }

  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: result }));
  } catch {
    // ignore storage errors
  }

  return result;
}
