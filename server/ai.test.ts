import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AIServiceError, askModel } from './ai.js';

const originalKey = process.env.AI_API_KEY;

afterEach(() => {
  if (originalKey === undefined) delete process.env.AI_API_KEY;
  else process.env.AI_API_KEY = originalKey;
});

describe('askModel configuration', () => {
  it('surfaces a setup message when no AI API key is configured', async () => {
    delete process.env.AI_API_KEY;
    await assert.rejects(askModel([{ role: 'user', content: 'Explain fractions.' }]), (error: unknown) =>
      error instanceof AIServiceError && error.statusCode === 503 && error.message.includes('AI_API_KEY'));
  });
});
