// Rewrites the block between <!-- recent:start --> and <!-- recent:end --> in README.md
// with your most recently pushed public repos. Zero dependencies; runs on Node 20+.
import { readFile, writeFile } from "node:fs/promises";

const user = process.env.GH_USER;
const token = process.env.GITHUB_TOKEN;
const limit = Number(process.env.LIMIT ?? 5);
if (!user) throw new Error("GH_USER is required");

const res = await fetch(
  `https://api.github.com/users/${user}/repos?sort=pushed&per_page=30&type=owner`,
  { headers: { Accept: "application/vnd.github+json", ...(token && { Authorization: `Bearer ${token}` }) } },
);
if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);

const repos = (await res.json())
  .filter((r) => !r.fork && !r.archived && r.name !== user) // skip the profile repo itself
  .slice(0, limit);

const ago = (iso) => {
  const days = Math.floor((Date.now() - new Date(iso)) / 86_400_000);
  return days === 0 ? "today" : days === 1 ? "yesterday" : `${days}d ago`;
};

const rows = repos.map((r) => {
  const lang = r.language ? ` · ${r.language}` : "";
  return `- [${r.name}](${r.html_url})${lang} · ${ago(r.pushed_at)}`;
});

const readme = await readFile("README.md", "utf8");
const next = readme.replace(
  /(<!-- recent:start -->)[\s\S]*?(<!-- recent:end -->)/,
  `$1\n${rows.join("\n") || "_nothing public yet_"}\n$2`,
);

if (next !== readme) {
  await writeFile("README.md", next);
  console.log(`updated with ${rows.length} repos`);
} else {
  console.log("no change");
}
