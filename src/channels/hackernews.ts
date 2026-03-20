import { Type } from '@sinclair/typebox';
import { type ChannelTool, outputOnly } from './types.js';

const PLATFORM = 'Hacker News';

export function createHackernewsTool(): ChannelTool {
  return {
    name: 'publish_hackernews',
    label: 'Prepare Hacker News submission',
    description:
      'Hacker News has no posting API. This tool formats your content for manual submission at https://news.ycombinator.com/submit.',
    parameters: Type.Object({
      title: Type.String({
        description:
          'Submission title — keep it factual, no marketing speak. HN strips clickbait.',
        maxLength: 80,
      }),
      url: Type.Optional(
        Type.String({
          description: 'URL to submit. Omit for an Ask HN / Show HN text post.',
        }),
      ),
      text: Type.Optional(
        Type.String({
          description:
            'Body text (only for text posts without a URL). Used for Ask HN or Show HN.',
        }),
      ),
      showHN: Type.Optional(
        Type.Boolean({
          description:
            'Prefix title with "Show HN: " — use when showing something you built',
          default: false,
        }),
      ),
    }),
    async execute(_toolCallId, params) {
      const prefix = params.showHN ? 'Show HN: ' : '';
      const title = `${prefix}${params.title}`;

      let formatted = `**Title:** ${title}\n`;
      if (params.url) {
        formatted += `**URL:** ${params.url}\n`;
      }
      if (params.text) {
        formatted += `\n**Text:**\n${params.text}\n`;
      }
      formatted += `\n**Submit at:** https://news.ycombinator.com/submit`;
      formatted += `\n\n**Tips:**`;
      formatted += `\n- Best posting times: weekday mornings US Eastern (9-11 AM ET)`;
      formatted += `\n- Avoid marketing language — HN readers value technical substance`;
      formatted += `\n- Be ready to answer questions in the comments`;

      return outputOnly(PLATFORM, formatted);
    },
  };
}
