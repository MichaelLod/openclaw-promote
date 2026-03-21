import { createHmac, randomBytes } from 'node:crypto';
import { Type } from '@sinclair/typebox';
import { type ChannelTool, type PromoteConfig, notConfigured, success, error } from './types.js';

const PLATFORM = 'Twitter/X';

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function buildOAuthHeader(
  method: string,
  url: string,
  cfg: NonNullable<PromoteConfig['twitter']>,
  body?: string,
): string {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = randomBytes(16).toString('hex');

  const oauthParams: Record<string, string> = {
    oauth_consumer_key: cfg.apiKey,
    oauth_nonce: nonce,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp,
    oauth_token: cfg.accessToken,
    oauth_version: '1.0',
  };

  // For JSON body requests, only OAuth params go in the signature base
  const sigParams = new URLSearchParams(
    Object.entries(oauthParams).sort(([a], [b]) => a.localeCompare(b)),
  );
  const sigBase = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(sigParams.toString()),
  ].join('&');

  const sigKey = `${percentEncode(cfg.apiSecret)}&${percentEncode(cfg.accessTokenSecret)}`;
  const signature = createHmac('sha1', sigKey)
    .update(sigBase)
    .digest('base64');

  oauthParams.oauth_signature = signature;

  const header = Object.entries(oauthParams)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${percentEncode(k)}="${percentEncode(v)}"`)
    .join(', ');

  return `OAuth ${header}`;
}

export function createTwitterTool(config: PromoteConfig): ChannelTool {
  return {
    name: 'publish_twitter',
    label: 'Post to Twitter/X',
    description:
      'Post a tweet to Twitter/X. Supports text tweets up to 280 characters. Requires OAuth 1.0a credentials in the plugin config.',
    parameters: Type.Object({
      text: Type.String({
        description: 'Tweet text (max 280 characters)',
        maxLength: 280,
      }),
      replyToId: Type.Optional(
        Type.String({ description: 'Tweet ID to reply to' }),
      ),
      quoteId: Type.Optional(
        Type.String({ description: 'Tweet ID to quote' }),
      ),
    }),
    async execute(_toolCallId, params) {
      const cfg = config.twitter;
      if (!cfg) return notConfigured(PLATFORM);

      try {
        const url = 'https://api.twitter.com/2/tweets';
        const payload: Record<string, unknown> = { text: params.text };
        if (params.replyToId) {
          payload.reply = { in_reply_to_tweet_id: params.replyToId };
        }
        if (params.quoteId) {
          payload.quote_tweet_id = params.quoteId;
        }
        const body = JSON.stringify(payload);

        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: buildOAuthHeader('POST', url, cfg, body),
            'Content-Type': 'application/json',
          },
          body,
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`${res.status}: ${text}`);
        }
        const tweet = (await res.json()) as {
          data: { id: string; text: string };
        };
        const tweetUrl = `https://x.com/i/status/${tweet.data.id}`;
        return success(PLATFORM, tweetUrl, tweet.data.id);
      } catch (err) {
        return error(PLATFORM, err);
      }
    },
  };
}
