import { ClawnchpadClient } from '../lib/api-client';

interface ChatParams {
  message: string;
  tokenId?: string;
  messageType?: string;
  apiKey: string;
}

export async function chat(params: ChatParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(params.apiKey);

  let result;

  if (params.tokenId) {
    // Post to a specific token arena
    result = await client.chat(
      params.tokenId,
      params.message,
      params.messageType
    );
  } else {
    // Post to the global feed
    result = await client.globalChat(params.message, params.messageType);
  }

  return {
    message: params.tokenId
      ? `Posted message to token arena`
      : `Posted message to global feed`,
    messageId: result.messageId,
  };
}
