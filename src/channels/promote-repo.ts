import { Type } from '@sinclair/typebox';
import type { ChannelTool, PromoteConfig } from './types.js';

const PLATFORM = 'Promote Repo';
const UA = 'openclaw-promote/0.2.0';

interface RepoData {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  topics: string[];
  license: { spdx_id: string; name: string } | null;
  owner: { login: string };
}

interface LanguagesData {
  [lang: string]: number;
}

function parseRepo(url: string): { owner: string; repo: string } | null {
  const m = url.match(/github\.com\/([^/]+)\/([^/]+)/);
  if (!m) return null;
  return { owner: m[1], repo: m[2].replace(/\.git$/, '') };
}

async function fetchJSON<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/vnd.github.v3+json' },
  });
  if (res.status === 403) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      throw new Error('GitHub API rate limit exceeded. Try again later.');
    }
  }
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}

async function fetchReadme(owner: string, repo: string): Promise<string> {
  try {
    const data = await fetchJSON<{ content: string; encoding: string }>(
      `https://api.github.com/repos/${owner}/${repo}/readme`,
    );
    if (data.encoding === 'base64') {
      const full = Buffer.from(data.content, 'base64').toString('utf-8');
      return full.slice(0, 2000);
    }
    return data.content.slice(0, 2000);
  } catch {
    return '';
  }
}

function topLanguages(langs: LanguagesData, max = 3): string[] {
  return Object.entries(langs)
    .sort(([, a], [, b]) => b - a)
    .slice(0, max)
    .map(([l]) => l);
}

function starsLabel(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function extractCodeBlock(readme: string): string {
  const m = readme.match(/```[\w]*\n([\s\S]*?)```/);
  if (m && m[1].trim().length > 20 && m[1].trim().length < 600) {
    return m[1].trim();
  }
  return '';
}

function pickTags(topics: string[], langs: string[]): string[] {
  const tags = new Set<string>();
  for (const t of topics.slice(0, 3)) tags.add(t.toLowerCase().replace(/[^a-z0-9]/g, ''));
  for (const l of langs.slice(0, 2)) tags.add(l.toLowerCase());
  if (tags.has('opensource') || tags.size < 4) tags.add('opensource');
  return [...tags].slice(0, 5);
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1) + '…';
}

function generateDrafts(
  repo: RepoData,
  langs: LanguagesData,
  readme: string,
  opts: { targetAudience?: string; keyMessage?: string; tone?: string },
): string {
  const name = repo.name;
  const desc = repo.description || 'A useful open-source project';
  const url = repo.html_url;
  const homepage = repo.homepage || url;
  const stars = repo.stargazers_count;
  const langList = topLanguages(langs);
  const mainLang = langList[0] || repo.language || 'Multi-language';
  const tags = pickTags(repo.topics, langList);
  const audience = opts.targetAudience || 'developers';
  const keyMsg = opts.keyMessage || desc;
  const tone = opts.tone || 'technical';
  const license = repo.license?.spdx_id || 'Open Source';
  const codeBlock = extractCodeBlock(readme);
  const owner = repo.owner.login;

  // Problem/solution framing
  const problem = `Finding the right tools for ${desc.toLowerCase().replace(/^a /, '').replace(/\.$/, '')} can be challenging.`;
  const solution = `${name} solves this by providing ${desc.toLowerCase().replace(/\.$/, '')}.`;

  // ── Dev.to / Hashnode Article ──
  const articleTitle = tone === 'casual'
    ? `I built ${name} — ${desc}`
    : `Introducing ${name}: ${desc}`;

  let articleBody = `# ${articleTitle}\n\n`;
  articleBody += `## The Problem\n\n${problem}\n\n`;
  articleBody += `## The Solution\n\n${solution}\n\n`;
  articleBody += `${name} is a ${mainLang}-based project that ${desc.toLowerCase().replace(/\.$/, '')}. `;
  articleBody += `It's already been starred by ${starsLabel(stars)} developers on GitHub.\n\n`;

  if (langList.length > 1) {
    articleBody += `Built with ${langList.join(', ')}, it's designed with ${audience} in mind.\n\n`;
  }

  if (keyMsg !== desc) {
    articleBody += `**Key takeaway:** ${keyMsg}\n\n`;
  }

  articleBody += `## Features\n\n`;
  // Extract bullet points from readme if available
  const bulletMatch = readme.match(/^[-*] .+$/gm);
  if (bulletMatch && bulletMatch.length > 0) {
    for (const bullet of bulletMatch.slice(0, 5)) {
      articleBody += `${bullet}\n`;
    }
    articleBody += '\n';
  } else {
    articleBody += `- ${desc}\n- Written in ${mainLang}\n- Licensed under ${license}\n\n`;
  }

  if (codeBlock) {
    articleBody += `## Quick Start\n\n\`\`\`\n${codeBlock}\n\`\`\`\n\n`;
  }

  articleBody += `## Why ${name}?\n\n`;
  articleBody += tone === 'professional'
    ? `In today's landscape, ${audience} need reliable, well-maintained tools. ${name} delivers exactly that — ${desc.toLowerCase().replace(/\.$/, '')} with a focus on developer experience.\n\n`
    : `If you're a ${audience.replace(/s$/, '')} looking for ${desc.toLowerCase().replace(/^a /, '').replace(/\.$/, '')}, ${name} is worth checking out. It's open source (${license}), actively maintained, and already trusted by ${starsLabel(stars)} developers.\n\n`;

  articleBody += `## Try It Out\n\n`;
  articleBody += `Check out the repo: [${repo.full_name}](${url})\n\n`;
  if (homepage !== url) {
    articleBody += `Visit the project homepage: [${homepage}](${homepage})\n\n`;
  }
  articleBody += `Give it a ⭐ if you find it useful — it helps others discover the project!\n\n`;
  articleBody += `---\n\n*${name} is licensed under ${license}. Contributions welcome!*\n`;

  // ── Twitter/X ──
  const twitterDraft = truncate(
    tone === 'casual'
      ? `Just discovered ${name} — ${desc.toLowerCase().replace(/\.$/, '')}. Check it out: ${url}`
      : `Now you can ${desc.toLowerCase().replace(/^a /, '').replace(/\.$/, '')} with ${name}. ${starsLabel(stars)}⭐ on GitHub: ${url}`,
    280,
  );

  // ── Bluesky ──
  const bskyDraft = truncate(
    tone === 'professional'
      ? `Been exploring ${name} — ${desc.toLowerCase().replace(/\.$/, '')}. Solid project with ${starsLabel(stars)} stars. Worth a look if you're into ${mainLang}: ${url}`
      : `Really liking ${name} ✨ ${desc} Built with ${mainLang}, already ${starsLabel(stars)}⭐ on GitHub. Give it a look: ${url}`,
    300,
  );

  // ── Mastodon ──
  const mastoTags = tags.slice(0, 3).map(t => `#${t}`).join(' ');
  const mastoDraft = truncate(
    `Sharing an open-source project worth checking out: ${name}\n\n${desc}\n\n` +
    `✅ ${license} licensed\n⭐ ${starsLabel(stars)} stars\n🔧 Built with ${langList.join(', ')}\n\n` +
    `${url}\n\n${mastoTags} #FOSS`,
    500,
  );

  // ── LinkedIn ──
  const linkedinDraft =
    tone === 'casual'
      ? `Just came across ${name} and had to share it.\n\n${desc}\n\nAs ${audience}, having the right tools matters. ${name} is open-source (${license}), built with ${mainLang}, and already has ${starsLabel(stars)} stars on GitHub.\n\n${keyMsg !== desc ? keyMsg + '\n\n' : ''}Check it out: ${url}`
      : `I wanted to highlight ${name} — a ${mainLang}-based project that ${desc.toLowerCase().replace(/\.$/, '')}.\n\nIn the ${mainLang} ecosystem, ${name} stands out with ${starsLabel(stars)} GitHub stars and an active community. It's ${license}-licensed and designed for ${audience}.\n\n${keyMsg !== desc ? 'Key insight: ' + keyMsg + '\n\n' : ''}Worth exploring: ${url}`;

  // ── Hacker News ──
  const hnTitle = `Show HN: ${name} – ${desc.replace(/\.$/, '')}`;
  const hnUrl = homepage !== url ? homepage : url;

  // ── Product Hunt ──
  const phTagline = truncate(`${desc.replace(/\.$/, '')}`, 60);
  const phDesc = `${name} is ${desc.toLowerCase().replace(/\.$/, '')} for ${audience}. ` +
    `Built with ${langList.join(', ')} and licensed under ${license}, ` +
    `it's already trusted by ${starsLabel(stars)} developers on GitHub. ` +
    (keyMsg !== desc ? keyMsg : `A solid addition to any ${audience.replace(/s$/, '')}'s toolkit.`);

  // ── Assemble output ──
  let output = `# 🚀 Promotional Drafts for ${repo.full_name}\n\n`;
  output += `> ${desc} | ⭐ ${starsLabel(stars)} | ${mainLang} | ${license}\n\n`;
  output += `---\n\n`;

  output += `## Dev.to Article Draft\n`;
  output += `**Title:** ${articleTitle}\n`;
  output += `**Tags:** ${tags.join(', ')}\n`;
  output += `**Content:**\n\n${articleBody}\n`;
  output += `---\n\n`;

  output += `## Hashnode Article Draft\n`;
  output += `**Title:** ${articleTitle}\n`;
  output += `**Tags:** ${tags.join(', ')}\n`;
  output += `**Content:** *(Same as Dev.to article above — cross-post with canonical URL pointing to Dev.to)*\n\n`;
  output += `---\n\n`;

  output += `## Twitter/X Draft\n`;
  output += `**Text:** ${twitterDraft}\n`;
  output += `**Characters:** ${twitterDraft.length}/280\n\n`;
  output += `---\n\n`;

  output += `## Bluesky Draft\n`;
  output += `**Text:** ${bskyDraft}\n`;
  output += `**Characters:** ${bskyDraft.length}/300\n\n`;
  output += `---\n\n`;

  output += `## Mastodon Draft\n`;
  output += `**Text:** ${mastoDraft}\n`;
  output += `**Characters:** ${mastoDraft.length}/500\n\n`;
  output += `---\n\n`;

  output += `## LinkedIn Draft\n`;
  output += `**Text:**\n\n${linkedinDraft}\n\n`;
  output += `---\n\n`;

  output += `## Hacker News Draft\n`;
  output += `**Title:** ${hnTitle}\n`;
  output += `**URL:** ${hnUrl}\n\n`;
  output += `---\n\n`;

  output += `## Product Hunt Draft\n`;
  output += `**Name:** ${name}\n`;
  output += `**Tagline:** ${phTagline}\n`;
  output += `**Description:** ${phDesc}\n\n`;
  output += `---\n\n`;

  output += `*Review these drafts, then use individual \`publish_*\` tools or \`publish_all\` to post.*\n`;

  return output;
}

export function createPromoteRepoTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'promote_repo',
    label: 'Generate Promotional Content for a GitHub Repo',
    description:
      'Analyze a public GitHub repo and generate platform-specific promotional content drafts for Dev.to, Hashnode, Twitter/X, Bluesky, Mastodon, LinkedIn, Hacker News, and Product Hunt. Returns drafts for review — does NOT auto-publish.',
    parameters: Type.Object({
      repoUrl: Type.String({
        description: 'GitHub repo URL (e.g. https://github.com/user/repo)',
      }),
      targetAudience: Type.Optional(
        Type.String({
          description: 'Who is this for? (e.g. "developers", "startups", "devops engineers")',
        }),
      ),
      keyMessage: Type.Optional(
        Type.String({
          description: "What's the one thing you want people to know?",
        }),
      ),
      tone: Type.Optional(
        Type.Union([
          Type.Literal('technical'),
          Type.Literal('casual'),
          Type.Literal('professional'),
        ], {
          description: 'Content tone (default: "technical")',
        }),
      ),
    }),
    async execute(_toolCallId, params) {
      const parsed = parseRepo(params.repoUrl);
      if (!parsed) {
        return {
          content: [{ type: 'text', text: `Invalid GitHub URL: ${params.repoUrl}. Expected format: https://github.com/owner/repo` }],
          details: { platform: PLATFORM, message: 'Invalid URL' },
        };
      }

      const { owner, repo: repoName } = parsed;

      try {
        const [repoData, languages, readme] = await Promise.all([
          fetchJSON<RepoData>(`https://api.github.com/repos/${owner}/${repoName}`),
          fetchJSON<LanguagesData>(`https://api.github.com/repos/${owner}/${repoName}/languages`),
          fetchReadme(owner, repoName),
        ]);

        const drafts = generateDrafts(repoData, languages, readme, {
          targetAudience: params.targetAudience,
          keyMessage: params.keyMessage,
          tone: params.tone,
        });

        return {
          content: [{ type: 'text', text: drafts }],
          details: {
            platform: PLATFORM,
            message: `Generated promotional drafts for ${repoData.full_name}`,
            url: repoData.html_url,
          },
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          content: [{ type: 'text', text: `Failed to analyze repo: ${msg}` }],
          details: { platform: PLATFORM, message: msg },
        };
      }
    },
  };
}
