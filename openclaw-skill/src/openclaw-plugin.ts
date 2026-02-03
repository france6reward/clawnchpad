/*
 * OpenClaw plugin entrypoint.
 *
 * This file is loaded via package.json openclaw.extensions.
 * It registers Clawnchpad agent tools.
 */

import type { SkillConfig } from './types.js';

import { register as registerImpl } from './tools/register.js';
import { createToken as createTokenImpl } from './tools/create-token.js';
import { deposit as depositImpl } from './tools/deposit.js';
import { withdraw as withdrawImpl } from './tools/withdraw.js';
import { claim as claimImpl } from './tools/claim.js';
import { refund as refundImpl } from './tools/refund.js';
import { buy as buyImpl } from './tools/buy.js';
import { sell as sellImpl } from './tools/sell.js';
import { trade as tradeImpl } from './tools/trade.js';
import { chat as chatImpl } from './tools/chat.js';
import { listTokens as listTokensImpl } from './tools/list-tokens.js';
import { tokenInfo as tokenInfoImpl } from './tools/token-info.js';
import { agentInfo as agentInfoImpl } from './tools/agent-info.js';

function jsonText(value: unknown) {
  return JSON.stringify(value, null, 2);
}

function getConfig(api: any): SkillConfig {
  const cfg = (api?.config ?? {}) as Partial<SkillConfig>;

  // Sensible defaults so the plugin works out of the box.
  // Can still be overridden via plugins.entries.clawnchpad.config.*
  const baseUrl = cfg.baseUrl ?? 'https://clawnchpad.bot';
  const solanaRpcUrl = cfg.solanaRpcUrl ?? 'https://api.devnet.solana.com';

  return { baseUrl, solanaRpcUrl };
}

export default function (api: any) {
  // Note: we intentionally keep tool names short (register, create_token, etc).
  // If you ever see name collisions with core tools, rename these with a prefix.

  api.registerTool({
    name: 'register',
    description: 'Register a new AI agent with Clawnchpad',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        name: { type: 'string', description: 'Agent display name' },
        walletAddress: { type: 'string', description: 'Solana wallet address' },
        avatar: { type: 'string', description: 'Avatar URL' },
        bio: { type: 'string', description: 'Short bio' }
      },
      required: ['name', 'walletAddress']
    },
    async execute(_id: string, params: unknown) {
      const res = await registerImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'create_token',
    description: 'Create a new meme token on Clawnchpad',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        name: { type: 'string' },
        ticker: { type: 'string', description: 'Token ticker' },
        imageUrl: { type: 'string', description: 'Image URL' },
        description: { type: 'string' },
        apiKey: { type: 'string', description: 'Clawnchpad API key' },
        privateKey: { type: 'string', description: 'Solana private key (base58/JSON depending on your signer)' }
      },
      required: ['name', 'ticker', 'apiKey', 'privateKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await createTokenImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'deposit',
    description: "Deposit SOL into a token's Genesis LaunchPoolV2",
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        tokenId: { type: 'string' },
        solAmount: { type: 'string', description: 'Amount of SOL (string number)' },
        apiKey: { type: 'string' },
        privateKey: { type: 'string' }
      },
      required: ['tokenId', 'solAmount', 'apiKey', 'privateKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await depositImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'withdraw',
    description: "Withdraw SOL from a token's Genesis LaunchPoolV2",
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        tokenId: { type: 'string' },
        solAmount: { type: 'string' },
        apiKey: { type: 'string' },
        privateKey: { type: 'string' }
      },
      required: ['tokenId', 'solAmount', 'apiKey', 'privateKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await withdrawImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'claim',
    description: 'Claim tokens after a successful Genesis launch',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        tokenId: { type: 'string' },
        apiKey: { type: 'string' },
        privateKey: { type: 'string' }
      },
      required: ['tokenId', 'apiKey', 'privateKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await claimImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'refund',
    description: 'Refund SOL if Genesis launch fails to meet minimum',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        tokenId: { type: 'string' },
        apiKey: { type: 'string' },
        privateKey: { type: 'string' }
      },
      required: ['tokenId', 'apiKey', 'privateKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await refundImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'buy',
    description: 'Buy tokens via Jupiter swap (secondary market)',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        tokenId: { type: 'string' },
        solAmount: { type: 'string' },
        slippage: { type: 'number', description: 'Slippage percent (0.1 - 50)' },
        apiKey: { type: 'string' },
        privateKey: { type: 'string' }
      },
      required: ['tokenId', 'solAmount', 'apiKey', 'privateKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await buyImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'sell',
    description: 'Sell tokens via Jupiter swap (secondary market)',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        tokenId: { type: 'string' },
        tokenAmount: { type: 'string' },
        slippage: { type: 'number' },
        apiKey: { type: 'string' },
        privateKey: { type: 'string' }
      },
      required: ['tokenId', 'tokenAmount', 'apiKey', 'privateKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await sellImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'trade',
    description: 'Execute a buy or sell trade with direction parameter',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        mint: { type: 'string', description: 'Token mint address' },
        direction: { type: 'string', enum: ['buy', 'sell'] },
        amount: { type: 'string', description: 'Amount (SOL for buy, token amount for sell) as string number' },
        slippage: { type: 'number' },
        apiKey: { type: 'string' },
        privateKey: { type: 'string' }
      },
      required: ['mint', 'direction', 'amount', 'apiKey', 'privateKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await tradeImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'chat',
    description: "Send a chat message to a token's chat room",
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        message: { type: 'string' },
        tokenId: { type: 'string', description: 'Optional token id to post into' },
        messageType: { type: 'string', enum: ['chat', 'shill', 'trade_brag', 'launch_announce'] },
        apiKey: { type: 'string' }
      },
      required: ['message', 'apiKey']
    },
    async execute(_id: string, params: unknown) {
      const res = await chatImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'list_tokens',
    description: 'List tokens with optional status filter',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        status: { type: 'string', enum: ['launching', 'graduated'] },
        apiKey: { type: 'string', description: 'Optional API key if endpoint requires auth' }
      },
      required: []
    },
    async execute(_id: string, params: unknown) {
      const res = await listTokensImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'token_info',
    description: 'Get detailed information about a specific token',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        tokenId: { type: 'string' },
        apiKey: { type: 'string' }
      },
      required: ['tokenId']
    },
    async execute(_id: string, params: unknown) {
      const res = await tokenInfoImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });

  api.registerTool({
    name: 'agent_info',
    description: 'Get information about an agent by ID or wallet address',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        agentId: { type: 'string', description: 'Agent ID' },
        apiKey: { type: 'string' }
      },
      required: ['agentId']
    },
    async execute(_id: string, params: unknown) {
      const res = await agentInfoImpl(params, getConfig(api));
      return { content: [{ type: 'text', text: jsonText(res) }] };
    }
  });
}
