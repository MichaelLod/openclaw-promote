import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig, notConfigured, success, error } from './types.js';

const PLATFORM = 'Hashnode';
const HASHNODE_GQL = 'https://gql.hashnode.com';

export function createHashnodeTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_hashnode',
    label: 'Publish to Hashnode',
    description:
      'Publish an article to Hashnode. Requires a personal access token and publication ID in the plugin config.',
    parameters: Type.Object({
      title: Type.String({ description: 'Article title' }),
      content: Type.String({ description: 'Article body in Markdown format' }),
      tags: Type.Optional(
        Type.Array(Type.String(), {
          description: 'Tag slugs (e.g. ["javascript", "webdev"])',
        }),
      ),
      subtitle: Type.Optional(Type.String({ description: 'Article subtitle' })),
      canonicalUrl: Type.Optional(
        Type.String({ description: 'Canonical URL for SEO (original source)' }),
      ),
    }),
    async execute(_toolCallId, params) {
      const cfg = config.hashnode;
      if (!cfg) return notConfigured(PLATFORM);

      try {
        const mutation = `
          mutation PublishPost($input: PublishPostInput!) {
            publishPost(input: $input) {
              post {
                id
                url
              }
            }
          }
        `;
        const variables = {
          input: {
            title: params.title,
            subtitle: params.subtitle,
            contentMarkdown: params.content,
            publicationId: cfg.publicationId,
            tags: (params.tags ?? []).map((slug: string) => ({
              slug,
              name: slug,
            })),
            originalArticleURL: params.canonicalUrl,
          },
        };

        const res = await fetch(HASHNODE_GQL, {
          method: 'POST',
          headers: {
            Authorization: cfg.token,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ query: mutation, variables }),
        });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`${res.status}: ${body}`);
        }
        const json = (await res.json()) as {
          data?: { publishPost?: { post?: { id: string; url: string } } };
          errors?: { message: string }[];
        };
        if (json.errors?.length) {
          throw new Error(json.errors.map((e) => e.message).join(', '));
        }
        const post = json.data?.publishPost?.post;
        if (!post) throw new Error('No post returned from Hashnode');
        return success(PLATFORM, post.url, post.id);
      } catch (err) {
        return error(PLATFORM, err);
      }
    },
  };
}
