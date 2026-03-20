import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig, notConfigured, success, error } from './types.js';

const PLATFORM = 'Medium';

export function createMediumTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_medium',
    label: 'Publish to Medium',
    description:
      'Publish an article to Medium. Requires a Medium integration token in the plugin config.',
    parameters: Type.Object({
      title: Type.String({ description: 'Article title' }),
      content: Type.String({ description: 'Article body in Markdown format' }),
      tags: Type.Optional(
        Type.Array(Type.String(), { description: 'Up to 5 tags', maxItems: 5 }),
      ),
      publishStatus: Type.Optional(
        Type.Union(
          [
            Type.Literal('public'),
            Type.Literal('draft'),
            Type.Literal('unlisted'),
          ],
          { description: 'Publish status (default: draft)', default: 'draft' },
        ),
      ),
    }),
    async execute(_toolCallId, params) {
      const cfg = config.medium;
      if (!cfg) return notConfigured(PLATFORM);

      try {
        const meRes = await fetch('https://api.medium.com/v1/me', {
          headers: { Authorization: `Bearer ${cfg.token}` },
        });
        if (!meRes.ok) throw new Error(`Failed to get user: ${meRes.status}`);
        const me = (await meRes.json()) as { data: { id: string } };

        const postRes = await fetch(
          `https://api.medium.com/v1/users/${me.data.id}/posts`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cfg.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              title: params.title,
              contentFormat: 'markdown',
              content: `# ${params.title}\n\n${params.content}`,
              tags: params.tags ?? [],
              publishStatus: params.publishStatus ?? 'draft',
            }),
          },
        );
        if (!postRes.ok) {
          const body = await postRes.text();
          throw new Error(`${postRes.status}: ${body}`);
        }
        const post = (await postRes.json()) as {
          data: { id: string; url: string };
        };
        return success(PLATFORM, post.data.url, post.data.id);
      } catch (err) {
        return error(PLATFORM, err);
      }
    },
  };
}
