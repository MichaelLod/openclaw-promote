import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig, notConfigured, success, error } from './types.js';

const PLATFORM = 'LinkedIn';

export function createLinkedinTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_linkedin',
    label: 'Post to LinkedIn',
    description:
      'Publish a post or share an article on LinkedIn. Requires an OAuth2 access token and person URN in the plugin config.',
    parameters: Type.Object({
      text: Type.String({ description: 'Post commentary text' }),
      articleUrl: Type.Optional(
        Type.String({ description: 'URL of article to share' }),
      ),
      articleTitle: Type.Optional(
        Type.String({ description: 'Title for the shared article' }),
      ),
      articleDescription: Type.Optional(
        Type.String({ description: 'Description for the shared article' }),
      ),
    }),
    async execute(_toolCallId, params) {
      const cfg = config.linkedin;
      if (!cfg) return notConfigured(PLATFORM);

      try {
        const body: Record<string, unknown> = {
          author: cfg.personUrn,
          commentary: params.text,
          visibility: 'PUBLIC',
          distribution: { feedDistribution: 'MAIN_FEED' },
          lifecycleState: 'PUBLISHED',
          isReshareDisabledByAuthor: false,
        };

        if (params.articleUrl) {
          body.content = {
            article: {
              source: params.articleUrl,
              title: params.articleTitle ?? '',
              description: params.articleDescription ?? '',
            },
          };
        }

        const res = await fetch('https://api.linkedin.com/rest/posts', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.accessToken}`,
            'Content-Type': 'application/json',
            'LinkedIn-Version': '202401',
            'X-Restli-Protocol-Version': '2.0.0',
          },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const text = await res.text();
          throw new Error(`${res.status}: ${text}`);
        }

        // LinkedIn returns the post URN in the x-restli-id header
        const postUrn = res.headers.get('x-restli-id') ?? '';
        const postId = postUrn.split(':').pop() ?? postUrn;
        const postUrl = `https://www.linkedin.com/feed/update/${postUrn}`;
        return success(PLATFORM, postUrl, postId);
      } catch (err) {
        return error(PLATFORM, err);
      }
    },
  };
}
