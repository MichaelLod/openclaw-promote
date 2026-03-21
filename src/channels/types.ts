import { type TObject } from '@sinclair/typebox';

export interface PublishResult {
  url?: string;
  id?: string;
  platform: string;
  message: string;
}

export interface ChannelTool {
  name: string;
  label: string;
  description: string;
  parameters: TObject;
  execute(toolCallId: string, params: any, signal?: AbortSignal): Promise<{
    content: { type: 'text'; text: string }[];
    details: PublishResult;
  }>;
}

export interface PromoteConfig {
  medium?: { token: string };
  devto?: { apiKey: string };
  hashnode?: { token: string; publicationId: string };
  reddit?: {
    clientId: string;
    clientSecret: string;
    username: string;
    password: string;
  };
  twitter?: {
    apiKey: string;
    apiSecret: string;
    accessToken: string;
    accessTokenSecret: string;
  };
  mastodon?: { instanceUrl: string; token: string };
  linkedin?: { accessToken: string; personUrn: string };
  bluesky?: {
    handle: string;
    appPassword: string;
    serviceUrl?: string;
  };
}

export function notConfigured(platform: string): {
  content: { type: 'text'; text: string }[];
  details: PublishResult;
} {
  return {
    content: [
      {
        type: 'text',
        text: `${platform} is not configured. Add credentials to the plugin config under plugins.entries.promote.config.${platform.toLowerCase()} in your OpenClaw config.`,
      },
    ],
    details: { platform, message: 'Not configured' },
  };
}

export function success(
  platform: string,
  url: string,
  id?: string,
): {
  content: { type: 'text'; text: string }[];
  details: PublishResult;
} {
  return {
    content: [{ type: 'text', text: `Published to ${platform}: ${url}` }],
    details: { platform, url, id, message: 'Published' },
  };
}

export function error(
  platform: string,
  err: unknown,
): {
  content: { type: 'text'; text: string }[];
  details: PublishResult;
} {
  const msg = err instanceof Error ? err.message : String(err);
  return {
    content: [{ type: 'text', text: `Failed to publish to ${platform}: ${msg}` }],
    details: { platform, message: msg },
  };
}

export function outputOnly(
  platform: string,
  formatted: string,
): {
  content: { type: 'text'; text: string }[];
  details: PublishResult;
} {
  return {
    content: [
      {
        type: 'text',
        text: `${platform} does not have a posting API. Here is your formatted content to submit manually:\n\n${formatted}`,
      },
    ],
    details: { platform, message: 'Output only — submit manually' },
  };
}
