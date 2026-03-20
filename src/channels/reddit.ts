import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig, notConfigured, success, error } from './types.js';

const PLATFORM = 'Reddit';

async function getAccessToken(cfg: NonNullable<PromoteConfig['reddit']>): Promise<string> {
  const auth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
  const res = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'openclaw-promote/0.1.0',
    },
    body: new URLSearchParams({
      grant_type: 'password',
      username: cfg.username,
      password: cfg.password,
    }),
  });
  if (!res.ok) throw new Error(`Reddit auth failed: ${res.status}`);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

export function createRedditTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_reddit',
    label: 'Post to Reddit',
    description:
      'Submit a post to a subreddit. Supports self (text) posts and link posts. Requires Reddit app credentials in the plugin config.',
    parameters: Type.Object({
      subreddit: Type.String({
        description: 'Subreddit name without the r/ prefix',
      }),
      title: Type.String({ description: 'Post title' }),
      content: Type.Optional(
        Type.String({
          description: 'Post body text (for self/text posts, Markdown supported)',
        }),
      ),
      url: Type.Optional(
        Type.String({ description: 'URL to submit (for link posts)' }),
      ),
      flairId: Type.Optional(
        Type.String({ description: 'Flair template ID' }),
      ),
    }),
    async execute(_toolCallId, params) {
      const cfg = config.reddit;
      if (!cfg) return notConfigured(PLATFORM);

      try {
        const token = await getAccessToken(cfg);
        const kind = params.url ? 'link' : 'self';
        const body: Record<string, string> = {
          sr: params.subreddit as string,
          kind,
          title: params.title as string,
          api_type: 'json',
        };
        if (kind === 'self' && params.content) {
          body.text = params.content as string;
        }
        if (kind === 'link' && params.url) {
          body.url = params.url as string;
        }
        if (params.flairId) {
          body.flair_id = params.flairId as string;
        }

        const res = await fetch('https://oauth.reddit.com/api/submit', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'openclaw-promote/0.1.0',
          },
          body: new URLSearchParams(body),
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`${res.status}: ${text}`);
        }
        const json = (await res.json()) as {
          json: {
            errors: string[][];
            data?: { id: string; name: string; url: string };
          };
        };
        if (json.json.errors.length) {
          throw new Error(
            json.json.errors.map((e) => e.join(': ')).join(', '),
          );
        }
        const post = json.json.data;
        if (!post) throw new Error('No post data returned');
        return success(PLATFORM, post.url, post.name);
      } catch (err) {
        return error(PLATFORM, err);
      }
    },
  };
}
