import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig } from './types.js';
import { createDevtoTool } from './devto.js';
import { createHashnodeTool } from './hashnode.js';
import { createTwitterTool } from './twitter.js';
import { createBlueskyTool } from './bluesky.js';
import { createMastodonTool } from './mastodon.js';
import { createLinkedinTool } from './linkedin.js';

interface ChannelResult {
  platform: string;
  status: 'success' | 'skipped' | 'failed';
  message: string;
  url?: string;
}

export function createPublishAllTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_all',
    label: 'Publish to all configured channels',
    description:
      'Publish content to ALL configured channels simultaneously. Blog platforms (Dev.to, Hashnode) receive the full article as a draft. Social platforms (Twitter/X, Bluesky, Mastodon, LinkedIn) receive the short text. Unconfigured channels are skipped.',
    parameters: Type.Object({
      title: Type.String({ description: 'Article title (for blog platforms)' }),
      content: Type.String({ description: 'Article body in Markdown (for blog platforms)' }),
      text: Type.Optional(
        Type.String({
          description: 'Short text for social platforms (Twitter, Bluesky, Mastodon, LinkedIn). Falls back to title + url if omitted.',
        }),
      ),
      url: Type.Optional(
        Type.String({ description: 'URL to share (used as canonical URL for blogs, shared on social)' }),
      ),
      tags: Type.Optional(
        Type.Array(Type.String(), { description: 'Tags for blog platforms' }),
      ),
    }),
    async execute(toolCallId, params) {
      const results: ChannelResult[] = [];
      const socialText = params.text ?? (params.url ? `${params.title} ${params.url}` : params.title);
      const promises: Promise<void>[] = [];

      // Blog platforms — publish as draft with full content
      if (config.devto) {
        const tool = createDevtoTool(config);
        promises.push(
          tool.execute(toolCallId, {
            title: params.title,
            content: params.content,
            tags: params.tags?.slice(0, 4),
            published: false,
            canonicalUrl: params.url,
          }).then((r) => {
            results.push({
              platform: r.details.platform,
              status: r.details.url ? 'success' : 'failed',
              message: r.details.message,
              url: r.details.url,
            });
          }).catch((err) => {
            results.push({ platform: 'Dev.to', status: 'failed', message: String(err) });
          }),
        );
      } else {
        results.push({ platform: 'Dev.to', status: 'skipped', message: 'Not configured' });
      }

      if (config.hashnode) {
        const tool = createHashnodeTool(config);
        promises.push(
          tool.execute(toolCallId, {
            title: params.title,
            content: params.content,
            tags: params.tags,
            canonicalUrl: params.url,
          }).then((r) => {
            results.push({
              platform: r.details.platform,
              status: r.details.url ? 'success' : 'failed',
              message: r.details.message,
              url: r.details.url,
            });
          }).catch((err) => {
            results.push({ platform: 'Hashnode', status: 'failed', message: String(err) });
          }),
        );
      } else {
        results.push({ platform: 'Hashnode', status: 'skipped', message: 'Not configured' });
      }

      // Social platforms — use short text
      const socialChannels: Array<{
        key: keyof PromoteConfig;
        name: string;
        createTool: () => ChannelTool;
        buildParams: () => Record<string, unknown>;
      }> = [
        {
          key: 'twitter',
          name: 'Twitter/X',
          createTool: () => createTwitterTool(config),
          buildParams: () => ({ text: socialText.slice(0, 280) }),
        },
        {
          key: 'bluesky',
          name: 'Bluesky',
          createTool: () => createBlueskyTool(config),
          buildParams: () => ({ text: socialText.slice(0, 300) }),
        },
        {
          key: 'mastodon',
          name: 'Mastodon',
          createTool: () => createMastodonTool(config),
          buildParams: () => ({ status: socialText.slice(0, 500) }),
        },
        {
          key: 'linkedin',
          name: 'LinkedIn',
          createTool: () => createLinkedinTool(config),
          buildParams: () => ({
            text: socialText,
            ...(params.url ? { articleUrl: params.url, articleTitle: params.title } : {}),
          }),
        },
      ];

      for (const ch of socialChannels) {
        if (config[ch.key]) {
          const tool = ch.createTool();
          promises.push(
            tool.execute(toolCallId, ch.buildParams()).then((r) => {
              results.push({
                platform: r.details.platform,
                status: r.details.url ? 'success' : 'failed',
                message: r.details.message,
                url: r.details.url,
              });
            }).catch((err) => {
              results.push({ platform: ch.name, status: 'failed', message: String(err) });
            }),
          );
        } else {
          results.push({ platform: ch.name, status: 'skipped', message: 'Not configured' });
        }
      }

      await Promise.allSettled(promises);

      // Build summary
      const lines = results.map((r) => {
        const icon = r.status === 'success' ? '✅' : r.status === 'skipped' ? '⏭️' : '❌';
        const urlPart = r.url ? ` → ${r.url}` : '';
        return `${icon} **${r.platform}**: ${r.message}${urlPart}`;
      });

      const succeeded = results.filter((r) => r.status === 'success').length;
      const failed = results.filter((r) => r.status === 'failed').length;
      const skipped = results.filter((r) => r.status === 'skipped').length;

      const summary = `Published to ${succeeded} channel(s), ${failed} failed, ${skipped} skipped.\n\n${lines.join('\n')}`;

      return {
        content: [{ type: 'text' as const, text: summary }],
        details: {
          platform: 'All',
          message: `${succeeded} published, ${failed} failed, ${skipped} skipped`,
        },
      };
    },
  };
}
