const BREW_RELEASES = "https://api.github.com/repos/Project-Builder-Schematics/homebrew-tap/releases";
const NPM_PACKAGE = "@pbuilder/sdk";
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

async function getJson(url, headers) {
  let response;
  try {
    response = await fetch(url, { headers });
  } catch {
    throw new Error("network");
  }
  if (response.status === 403 || response.status === 429) throw new Error("rate-limit");
  if (!response.ok) throw new Error("network");
  return response.json();
}

export async function fetchBrewDownloads(token) {
  const headers = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const releases = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const batch = await getJson(`${BREW_RELEASES}?per_page=${PAGE_SIZE}&page=${page}`, headers);
    releases.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  const withTotals = releases.map((release) => ({
    tag: release.tag_name,
    url: release.html_url,
    publishedAt: release.published_at,
    downloads: release.assets.reduce((sum, asset) => sum + asset.download_count, 0),
  }));
  return {
    total: withTotals.reduce((sum, release) => sum + release.downloads, 0),
    latest: withTotals.slice(0, 5),
  };
}

export async function fetchNpmDownloads() {
  const [point, range] = await Promise.all([
    getJson(`https://api.npmjs.org/downloads/point/last-month/${NPM_PACKAGE}`),
    getJson(`https://api.npmjs.org/downloads/range/last-month/${NPM_PACKAGE}`),
  ]);
  return { total: point.downloads, daily: range.downloads };
}
