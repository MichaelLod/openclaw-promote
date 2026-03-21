import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig, notConfigured, success, error } from './types.js';

const PLATFORM = 'Dev.to';

export function createDevtoTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_devto',
    label: 'Publish to Dev.to',
    description:
      'Publish an article to Dev.to. Requires a Dev.to API key in the plugin config.',
    parameters: Type.Object({
      title: Type.String({ description: 'Article title' }),
      content: Type.String({ description: 'Article body in Markdown format' }),
      tags: Type.Optional(
        Type.Array(Type.String(), {
          description: 'Up to 4 tags (lowercase, no spaces)',
          maxItems: 4,
        }),
      ),
      series: Type.Optional(
        Type.String({ description: 'Series name to group articles' }),
      ),
      published: Type.Optional(
        Type.Boolean({
          description: 'Publish immediately (default: false = draft)',
          default: false,
        }),
      ),
      canonicalUrl: Type.Optional(
        Type.String({ description: 'Canonical URL for SEO (original source)' }),
      ),
    }),
    async execute(_toolCallId, params) {
      const cfg = config.devto;
      if (!cfg) return notConfigured(PLATFORM);

      try {
        const res = await fetch('https://dev.to/api/articles', {
          method: 'POST',
          headers: {
            'api-key': cfg.apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            article: {
              title: params.title,
              body_markdown: params.content,
              tags: params.tags ?? [],
              series: params.series,
              published: params.published ?? false,
              canonical_url: params.canonicalUrl,
            },
          }),
        });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`${res.status}: ${body}`);
        }
        const article = (await res.json()) as { id: number; url: string };
        return success(PLATFORM, article.url, String(article.id));
      } catch (err) {
        return error(PLATFORM, err);
      }
    },
  };
}
