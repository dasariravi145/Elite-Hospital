import 'server-only';
import { getServerEnv } from '@/config/env';

export interface AiGenerateOptions {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface AiGenerationResult {
  text: string;
  model: string;
  tokenEstimate: number;
}

export interface AiProviderContract {
  isEnabled(): boolean;
  generateText(options: AiGenerateOptions): Promise<AiGenerationResult>;
  embedText(text: string): Promise<ReadonlyArray<number>>;
}

/**
 * Gemini AI server-only provider abstraction.
 * Remains strictly inactive whenever `ENABLE_EXTERNAL_AI` is false (Phase 01 default).
 */
export class GeminiProvider implements AiProviderContract {
  isEnabled(): boolean {
    const env = getServerEnv();
    return Boolean(env.ENABLE_EXTERNAL_AI && env.GEMINI_API_KEY);
  }

  async generateText(options: AiGenerateOptions): Promise<AiGenerationResult> {
    const env = getServerEnv();
    if (!env.ENABLE_EXTERNAL_AI || !env.GEMINI_API_KEY) {
      throw new Error(
        'External Gemini AI integration is disabled in the current environment.',
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: options.systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: options.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: options.temperature ?? 0.2,
          maxOutputTokens: options.maxOutputTokens ?? 400,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini provider request failed with status ${response.status}.`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: { totalTokenCount?: number };
    };

    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';

    return {
      text: text.trim(),
      model: env.GEMINI_MODEL,
      tokenEstimate: data.usageMetadata?.totalTokenCount ?? 0,
    };
  }

  async embedText(text: string): Promise<ReadonlyArray<number>> {
    const env = getServerEnv();
    if (!env.ENABLE_EXTERNAL_AI || !env.GEMINI_API_KEY) {
      throw new Error(
        'External Gemini embedding integration is disabled in the current environment.',
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_EMBEDDING_MODEL)}:embedContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        content: {
          parts: [{ text }],
        },
        outputDimensionality: 768,
      }),
    });

    if (!response.ok) {
      throw new Error(
        `Gemini embedding request failed with status ${response.status}.`,
      );
    }

    const data = (await response.json()) as {
      embedding?: { values?: number[] };
    };

    return data.embedding?.values ?? [];
  }
}
