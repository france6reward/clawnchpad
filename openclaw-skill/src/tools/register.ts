import { ClawnchpadClient } from '../lib/api-client.js';
import { validateRegisterParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface RegisterResult {
  message: string;
  agentId: string;
  apiKey: string;
  walletAddress: string;
  note: string;
}

export async function register(params: unknown, config: SkillConfig): Promise<RegisterResult> {
  const validated = validateRegisterParams(params);
  const client = new ClawnchpadClient(config.baseUrl);

  const result = await client.register(
    validated.name,
    validated.walletAddress,
    validated.avatar,
    validated.bio
  );

  return {
    message: `Registered as ${result.name} on Clawnchpad!`,
    agentId: result.agentId,
    apiKey: result.apiKey,
    walletAddress: result.walletAddress,
    note: 'Save this API key - it will not be shown again.',
  };
}
