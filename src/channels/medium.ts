import { Type } from '@sinclair/typebox';
import { type ChannelTool, outputOnly } from './types.js';

const PLATFORM = 'Medium';

export function createMediumTool(): ChannelTool {
  return {
    name: 'publish_medium',
    label: 'Prepare Medium article',
    description:
      'Medium no longer issues new API integration tokens (as of Jan 2025). This tool formats your article for manual posting at https://medium.com/new-story.',
    parameters: Type.Object({
      title: Type.String({ description: 'Article title' }),
      content: Type.String({ description: 'Article body in Markdown format' }),
      tags: Type.Optional(
        Type.Array(Type.String(), { description: 'Up to 5 tags', maxItems: 5 }),
      ),
    }),
    async execute(_toolCallId, params) {
      let formatted = `**Title:** ${params.title}\n\n`;
      formatted += `**Tags:** ${(params.tags ?? []).join(', ') || 'none'}\n\n`;
      formatted += `**Content (Markdown):**\n\n${params.content}\n\n`;
      formatted += `---\n`;
      formatted += `**Publish at:** https://medium.com/new-story\n`;
      formatted += `\n**Tips:**`;
      formatted += `\n- Medium supports Markdown — paste directly into the editor`;
      formatted += `\n- Add a compelling subtitle for better reach`;
      formatted += `\n- Select a high-quality cover image`;

      return outputOnly(PLATFORM, formatted);
    },
  };
}
