import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig, notConfigured, success, error } from './types.js';

const PLATFORM = 'Bluesky';
const DEFAULT_SERVICE = 'https://bsky.social';

interface BlueskySession {
  did: string;
  accessJwt: string;
}

interface ByteSlice {
  byteStart: number;
  byteEnd: number;
}

interface Facet {
  index: ByteSlice;
  features: { $type: string; uri: string }[];
}

function detectLinkFacets(text: string): Facet[] {
  const encoder = new TextEncoder();
  const facets: Facet[] = [];
  const urlRegex = /https?:\/\/[^\s<>)"']+/g;
  let match;
  while ((match = urlRegex.exec(text)) !== null) {
    const beforeBytes = encoder.encode(text.slice(0, match.index)).byteLength;
    const matchBytes = encoder.encode(match[0]).byteLength;
    facets.push({
      index: {
        byteStart: beforeBytes,
        byteEnd: beforeBytes + matchBytes,
      },
      features: [{ $type: 'app.bsky.richtext.facet#link', uri: match[0] }],
    });
  }
  return facets;
}

async function createSession(
  cfg: NonNullable<PromoteConfig['bluesky']>,
): Promise<BlueskySession> {
  const serviceUrl = (cfg.serviceUrl ?? DEFAULT_SERVICE).replace(/\/+$/, '');
  const res = await fetch(
    `${serviceUrl}/xrpc/com.atproto.server.createSession`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: cfg.handle,
        password: cfg.appPassword,
      }),
    },
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Bluesky login failed: ${res.status}: ${body}`);
  }
  return (await res.json()) as BlueskySession;
}

export function createBlueskyTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_bluesky',
    label: 'Post to Bluesky',
    description:
      'Post to Bluesky (AT Protocol). URLs in the text are automatically converted to clickable links. Requires handle and app password in the plugin config.',
    parameters: Type.Object({
      text: Type.String({
        description: 'Post text (max 300 characters)',
        maxLength: 300,
      }),
    }),
    async execute(_toolCallId, params) {
      const cfg = config.bluesky;
      if (!cfg) return notConfigured(PLATFORM);

      try {
        const session = await createSession(cfg);
        const serviceUrl = (cfg.serviceUrl ?? DEFAULT_SERVICE).replace(
          /\/+$/,
          '',
        );

        const text = params.text as string;
        const facets = detectLinkFacets(text);

        const record: Record<string, unknown> = {
          $type: 'app.bsky.feed.post',
          text,
          createdAt: new Date().toISOString(),
        };
        if (facets.length) {
          record.facets = facets;
        }

        const res = await fetch(
          `${serviceUrl}/xrpc/com.atproto.repo.createRecord`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.accessJwt}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              repo: session.did,
              collection: 'app.bsky.feed.post',
              record,
            }),
          },
        );
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`${res.status}: ${body}`);
        }
        const result = (await res.json()) as { uri: string; cid: string };
        // Convert AT URI to web URL
        const rkey = result.uri.split('/').pop()!;
        const webUrl = `https://bsky.app/profile/${cfg.handle}/post/${rkey}`;
        return success(PLATFORM, webUrl, result.uri);
      } catch (err) {
        return error(PLATFORM, err);
      }
    },
  };
}
