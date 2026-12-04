const ORG = "Project-Builder-Schematics";
const PAGE_SIZE = 100;
const MAX_PAGES = 5;

export const PUBLIC_TABS = [
  { id: "public", label: "Public", repo: "project-builder-feedback" },
  { id: "sdk", label: "SDK", repo: "project-builder-sdk" },
];
export const PRIVATE_TABS = [
  { id: "cli", label: "CLI", repo: "project-builder-cli" },
  { id: "engine", label: "Engine", repo: "project-builder-engine" },
];
export const ISSUE_TYPES = ["Bug", "Improvement", "Proposal"];

export class GitHubError extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

function normalize(raw) {
  return {
    number: raw.number,
    title: raw.title,
    url: raw.html_url,
    state: raw.state,
    type: raw.type?.name ?? null,
    labels: raw.labels.map((label) => (typeof label === "string" ? label : label.name)),
    createdAt: raw.created_at,
    closedAt: raw.closed_at ?? null,
    updatedAt: raw.updated_at,
  };
}

export async function fetchIssues(repo, token) {
  const headers = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const issues = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    let response;
    try {
      response = await fetch(
        `https://api.github.com/repos/${ORG}/${repo}/issues?state=all&per_page=${PAGE_SIZE}&page=${page}`,
        { headers },
      );
    } catch {
      throw new GitHubError("network");
    }
    if (response.status === 401) throw new GitHubError("unauthorized");
    if (response.status === 404) throw new GitHubError("not-found");
    if (response.status === 403 || response.status === 429) throw new GitHubError("rate-limit");
    if (!response.ok) throw new GitHubError("network");
    const batch = await response.json();
    issues.push(...batch.filter((item) => !item.pull_request).map(normalize));
    if (batch.length < PAGE_SIZE) break;
  }
  return issues;
}
