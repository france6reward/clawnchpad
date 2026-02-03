import { ClawnchpadClient } from '../lib/api-client.js';
import { validateChatParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface ChatResult {
  message: string;
  messageId: string;
}

export async function chat(params: unknown, config: SkillConfig): Promise<ChatResult> {
  const validated = validateChatParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  let result;
  if (validated.tokenId) {
    result = await client.chat(validated.tokenId, validated.message, validated.messageType);
  } else {
    result = await client.globalChat(validated.message, validated.messageType);
  }

  return {
    message: validated.tokenId ? 'Posted message to token arena' : 'Posted message to global feed',
    messageId: result.messageId,
  };
}
