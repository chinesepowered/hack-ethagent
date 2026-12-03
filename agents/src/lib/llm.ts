import { env } from "./env.js";

/**
 * Minimal OpenAI-compatible chat client (works with W&B Inference, OpenAI, vLLM, Ollama...).
 * Returns parsed JSON; the model's private reasoning, if the provider exposes it, is dropped.
 */
export interface LlmResult<T> {
  data: T;
  model: string;
  latencyMs: number;
}

export async function chatJson<T>(system: string, user: string, opts: { maxTokens?: number; temperature?: number } = {}): Promise<LlmResult<T>> {
  if (!env.llmApiKey) throw new Error("LLM_API_KEY is not set");
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    const started = Date.now();
    // Reasoning models think first (briefly); if a provider ever returns only thoughts and no
    // answer, the retry switches thinking off so the crew is never left without a decision.
    const thinking = attempt === 0 ? { reasoning_effort: process.env.LLM_REASONING_EFFORT ?? "low" } : { chat_template_kwargs: { enable_thinking: false } };
    try {
      const res = await fetch(`${env.llmBaseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${env.llmApiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: env.llmModel,
          temperature: opts.temperature ?? 0.2,
          max_tokens: opts.maxTokens ?? 2500,
          response_format: { type: "json_object" },
          ...thinking,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
      });
      if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const body = await res.json();
      const content: string = body.choices?.[0]?.message?.content ?? "";
      return { data: extractJson<T>(content), model: body.model ?? env.llmModel, latencyMs: Date.now() - started };
    } catch (e) {
      lastError = e;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  throw lastError;
}

export function extractJson<T>(text: string): T {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```(?:json)?/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error(`no JSON object in model output: ${cleaned.slice(0, 200)}`);
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}
