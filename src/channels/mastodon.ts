import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig, notConfigured, success, error } from './types.js';

const PLATFORM = 'Mastodon';

export function createMastodonTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_mastodon',
    label: 'Post to Mastodon',
    description:
      'Post a status to Mastodon. Requires instance URL and access token in the plugin config.',
    parameters: Type.Object({
      status: Type.String({
        description: 'Status text (max 500 characters on most instances)',
        maxLength: 500,
      }),
      visibility: Type.Optional(
        Type.Union(
          [
            Type.Literal('public'),
            Type.Literal('unlisted'),
            Type.Literal('private'),
            Type.Literal('direct'),
          ],
          { description: 'Visibility (default: public)', default: 'public' },
        ),
      ),
      spoilerText: Type.Optional(
        Type.String({ description: 'Content warning text' }),
      ),
    }),
    async execute(_toolCallId, params) {
      const cfg = config.mastodon;
      if (!cfg) return notConfigured(PLATFORM);

      try {
        const instanceUrl = cfg.instanceUrl.replace(/\/+$/, '');
        const res = await fetch(`${instanceUrl}/api/v1/statuses`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: params.status,
            visibility: params.visibility ?? 'public',
            spoiler_text: params.spoilerText,
          }),
        });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`${res.status}: ${body}`);
        }
        const status = (await res.json()) as { id: string; url: string };
        return success(PLATFORM, status.url, status.id);
      } catch (err) {
        return error(PLATFORM, err);
      }
    },
  };
}
