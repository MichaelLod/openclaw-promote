import type { OpenClawPluginApi } from 'openclaw/plugin-sdk/core';
import type { PromoteConfig } from './channels/types.js';
import { createMediumTool } from './channels/medium.js';
import { createDevtoTool } from './channels/devto.js';
import { createHashnodeTool } from './channels/hashnode.js';
import { createRedditTool } from './channels/reddit.js';
import { createTwitterTool } from './channels/twitter.js';
import { createMastodonTool } from './channels/mastodon.js';
import { createLinkedinTool } from './channels/linkedin.js';
import { createHackernewsTool } from './channels/hackernews.js';
import { createProducthuntTool } from './channels/producthunt.js';
import { createBlueskyTool } from './channels/bluesky.js';
import { createPublishAllTool } from './channels/publish-all.js';
import { createPromoteRepoTool } from './channels/promote-repo.js';

const promotePlugin = {
  id: 'promote',
  name: 'Promote',
  description:
    'Publish promotional content across multiple channels — Medium, Dev.to, Reddit, Hacker News, Twitter/X, Bluesky, Mastodon, LinkedIn, Hashnode, and Product Hunt',

  register(api: OpenClawPluginApi) {
    const config = (api.pluginConfig ?? {}) as PromoteConfig;

    // Always register all tools — each tool checks its own config
    // and returns a helpful message if not configured
    api.registerTool(createMediumTool());
    api.registerTool(createDevtoTool(config));
    api.registerTool(createHashnodeTool(config));
    api.registerTool(createRedditTool(config));
    api.registerTool(createTwitterTool(config));
    api.registerTool(createMastodonTool(config));
    api.registerTool(createLinkedinTool(config));
    api.registerTool(createHackernewsTool());
    api.registerTool(createProducthuntTool());
    api.registerTool(createBlueskyTool(config));
    api.registerTool(createPublishAllTool(config));
    api.registerTool(createPromoteRepoTool(config));
  },
};

export default promotePlugin;
