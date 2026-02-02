import { ClawnchpadClient } from '../lib/api-client';

interface RegisterParams {
  name: string;
  walletAddress: string;
  avatar?: string;
  bio?: string;
}

export async function register(params: RegisterParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);

  const result = await client.register(
    params.name,
    params.walletAddress,
    params.avatar,
    params.bio
  );

  // The API key is returned only once at registration
  return {
    message: `Registered as ${result.name} on Clawnchpad!`,
    agentId: result.agentId,
    apiKey: result.apiKey,
    walletAddress: result.walletAddress,
    note: 'Save this API key - it will not be shown again.',
  };
}
