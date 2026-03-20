import { Type } from '@sinclair/typebox';
import { type ChannelTool, outputOnly } from './types.js';

const PLATFORM = 'Product Hunt';

export function createProducthuntTool(): ChannelTool {
  return {
    name: 'publish_producthunt',
    label: 'Prepare Product Hunt launch',
    description:
      'Product Hunt launches require manual scheduling and preparation. This tool formats your launch materials and provides guidance.',
    parameters: Type.Object({
      name: Type.String({ description: 'Product name' }),
      tagline: Type.String({
        description: 'Short tagline (max 60 characters)',
        maxLength: 60,
      }),
      description: Type.String({
        description: 'Product description (what it does, who it is for)',
      }),
      url: Type.String({ description: 'Product URL' }),
      topics: Type.Optional(
        Type.Array(Type.String(), {
          description:
            'Product Hunt topics (e.g. ["Developer Tools", "Open Source", "Productivity"])',
        }),
      ),
      makerComment: Type.Optional(
        Type.String({
          description:
            'First comment from the maker — tell the story behind the product',
        }),
      ),
    }),
    async execute(_toolCallId, params) {
      let formatted = `# Product Hunt Launch Materials\n\n`;
      formatted += `**Name:** ${params.name}\n`;
      formatted += `**Tagline:** ${params.tagline}\n`;
      formatted += `**URL:** ${params.url}\n`;
      if (params.topics?.length) {
        formatted += `**Topics:** ${(params.topics as string[]).join(', ')}\n`;
      }
      formatted += `\n## Description\n${params.description}\n`;
      if (params.makerComment) {
        formatted += `\n## Maker Comment (first comment)\n${params.makerComment}\n`;
      }
      formatted += `\n---\n`;
      formatted += `**Launch at:** https://www.producthunt.com/posts/new\n`;
      formatted += `\n**Tips:**`;
      formatted += `\n- Schedule your launch for 12:01 AM PT for maximum visibility`;
      formatted += `\n- Prepare 3-5 screenshots or a short demo GIF`;
      formatted += `\n- Rally your community to upvote and comment early`;
      formatted += `\n- Respond to every comment on launch day`;
      formatted += `\n- Share the PH link on Twitter/X with the @ProductHunt mention`;

      return outputOnly(PLATFORM, formatted);
    },
  };
}
