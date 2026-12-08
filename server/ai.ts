type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export class AIServiceError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'AIServiceError';
    this.statusCode = statusCode;
  }
}

export async function askModel(messages: ChatMessage[], jsonMode = false): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw new AIServiceError('AI is not configured yet. Add AI_API_KEY to your server .env file to enable SOUL and AI-generated quizzes.', 503);
  }

  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {})
      }),
      signal: AbortSignal.timeout(45_000)
    });
  } catch {
    throw new AIServiceError('Could not reach the AI service. Check the server connection and AI_BASE_URL, then try again.', 502);
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new AIServiceError('The AI service rejected the configured credentials. Check AI_API_KEY.', 502);
    }
    if (response.status === 429) {
      throw new AIServiceError('The AI service is busy or its usage limit has been reached. Try again shortly.', 503);
    }
    throw new AIServiceError(`The AI service returned an error (${response.status}). Please try again.`, 502);
  }

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== 'object' || !('choices' in payload) || !Array.isArray(payload.choices)) {
    throw new AIServiceError('The AI service returned an unexpected response. Please try again.');
  }
  const first = payload.choices[0] as { message?: { content?: unknown } } | undefined;
  if (typeof first?.message?.content !== 'string' || !first.message.content.trim()) {
    throw new AIServiceError('The AI service returned an empty response. Please try again.');
  }
  return first.message.content.trim();
}
