import { pathToFileURL } from 'node:url';

const owner = 'f8qtn9kycq-crypto';
export const portfolioRepos = Object.freeze(['rehab-workout', 'Taigi-starter', 'FIRE', 'soreness-map']);

const urlFor = ({ repo, number, kind }) => `https://github.com/${owner}/${repo}/${kind === 'pr' ? 'pull' : 'issues'}/${number}`;
const linkFor = row => `[#${row.number}](${urlFor(row)})`;

function normalize(repo, row) {
  if (!Number.isSafeInteger(row.number) || row.number < 1 || row.state !== 'open') throw new Error(`Invalid open row from ${repo}`);
  const labels = new Set((row.labels ?? []).map(label => typeof label === 'string' ? label.trim().toLowerCase() : label?.name?.trim().toLowerCase()));
  const priority = [0, 1, 2, 3].filter(p => labels.has(`p${p}`) || labels.has(`priority: p${p}`) || labels.has(`priority:p${p}`));
  const kind = row.pull_request ? 'pr' : 'issue';
  const blocked = labels.has('blocked') || labels.has('status: blocked') || labels.has('needs human review');
  return { repo, kind, number: row.number, priority: priority.length === 1 ? priority[0] : null, blocked };
}

export async function collectPortfolio(fetchPage, pageSize = 100) {
  async function collectRepo(repo) {
    const rows = [];
    const seen = new Set();
    for (let page = 1; page <= 20; page++) {
      const result = await fetchPage(repo, page, pageSize);
      if (!Array.isArray(result) || result.length > pageSize) throw new Error(`Unexpected list from ${repo}`);
      for (const item of result) {
        const row = normalize(repo, item);
        if (seen.has(row.number)) throw new Error(`Duplicate or unstable pagination in ${repo}`);
        seen.add(row.number);
        rows.push(row);
      }
      if (result.length < pageSize) return rows.sort((a, b) => a.number - b.number);
    }
    throw new Error(`Pagination limit reached for ${repo}`);
  }

  // Finish the entire first scan before starting the verification scan.
  // Otherwise a fast single-page repo can change while a slower repo is read.
  // This detects observed changes, not an atomic cross-repo snapshot.
  const readAll = () => Promise.all(portfolioRepos.map(collectRepo));
  const first = await readAll();
  const second = await readAll();
  for (const [index, repo] of portfolioRepos.entries()) {
    if (JSON.stringify(first[index]) !== JSON.stringify(second[index])) {
      throw new Error(`Open inventory changed across verification reads for ${repo}`);
    }
  }
  return first.flat();
}

export function renderPortfolio(rows) {
  const list = rows => rows.length ? rows.map(linkFor).join('、') : '—';
  const lines = ['### 跨專案開放工單（GitHub 來源）', '', '| Repo | Issues | PRs（含草稿） |', '|---|---|---|'];
  for (const repo of portfolioRepos) {
    const group = rows.filter(row => row.repo === repo);
    lines.push(`| ${repo === 'soreness-map' ? 'soreness-map（另列）' : repo} | ${list(group.filter(row => row.kind === 'issue'))} | ${list(group.filter(row => row.kind === 'pr'))} |`);
  }
  const next = rows.filter(row => row.kind === 'issue' && !row.blocked && row.priority !== null).sort((a, b) => a.priority - b.priority);
  const triage = rows.filter(row => row.kind === 'issue' && !row.blocked && row.priority === null);
  const hold = rows.filter(row => row.blocked);
  lines.push('', '#### 下一步索引（僅依明確標記，不代表開始）',
    `- 有優先級：${next.length ? next.map(row => `P${row.priority} ${linkFor(row)}`).join('、') : '—'}`,
    `- 待分流：${list(triage)}`, `- 明確受阻／待真人：${list(hold)}`,
    '- 尚無明確標記的審查、依賴與目前實作，以原票和既有路線圖為準。');
  return lines.join('\n');
}

async function fetchPublicPage(repo, page, pageSize) {
  const url = new URL(`https://api.github.com/repos/${owner}/${repo}/issues`);
  for (const [key, val] of Object.entries({ state: 'open', sort: 'created', direction: 'asc', per_page: String(pageSize), page: String(page) })) url.searchParams.set(key, val);
  const response = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { Accept: 'application/vnd.github+json' } });
  if (!response.ok) throw new Error(`GitHub list unavailable for ${repo}: HTTP ${response.status}`);
  return response.json();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(renderPortfolio(await collectPortfolio(fetchPublicPage)));
}
