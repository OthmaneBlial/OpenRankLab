import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { freePromptAnswer, inspectPromptAnswer } from "./freePrompts";

const { generateText, model, bindings } = vi.hoisted(() => ({
  generateText: vi.fn(),
  model: vi.fn(),
  bindings: new Map<string, string>(),
}));
vi.mock("ai", () => ({ generateText }));
vi.mock("@openrouter/ai-sdk-provider", () => ({
  createOpenRouter: () => model,
}));
vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: (key: string) => bindings.get(key),
  isEveryAppServerAuthMode: () => false,
  isHostedServerAuthMode: () => false,
}));

afterEach(() => {
  vi.unstubAllEnvs();
});
beforeEach(() => {
  vi.stubEnv("OPENSEO_FREE_PROMPTS", "true");
  bindings.set("AUTH_MODE", "local_noauth");
  bindings.set("OPENROUTER_MODEL", "openrouter/free");
  bindings.set("OPENROUTER_API_KEY", "fake");
  bindings.delete("OPENROUTER_BASE_URL");
  generateText.mockResolvedValue({
    text: "<think>omitted</think>Answer",
    providerMetadata: { openrouter: { usage: { cost: 0 } } },
    response: { modelId: "test:free" },
  });
});

it("limits the whole request to free endpoints and returns the actual model", async () => {
  await expect(
    freePromptAnswer("How can I practise parking?"),
  ).resolves.toEqual({ text: "Answer", model: "test:free" });
  expect(model).toHaveBeenCalledWith(
    expect.stringMatching(/:free$/),
    expect.objectContaining({
      models: [expect.stringMatching(/:free$/), "openrouter/free"],
      extraBody: {
        reasoning: { enabled: false, exclude: true },
        provider: { max_price: { prompt: 0, completion: 0, request: 0 } },
      },
    }),
  );
  expect(generateText).toHaveBeenCalledWith(
    expect.objectContaining({
      maxRetries: 0,
      prompt: "How can I practise parking?",
    }),
  );
});

it("requires the local free mode before asking the provider", async () => {
  vi.stubEnv("OPENSEO_FREE_PROMPTS", undefined);
  await expect(freePromptAnswer("How does it work?")).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  expect(generateText).not.toHaveBeenCalled();
});

it("rejects an answer with an unexpected charge", async () => {
  generateText.mockResolvedValueOnce({
    text: "Paid answer",
    providerMetadata: { openrouter: { usage: { cost: 0.01 } } },
  });
  await expect(freePromptAnswer("Where can I park?")).rejects.toThrow(
    "UPSTREAM_UNAVAILABLE",
  );
});

it.each([
  ["AUTH_MODE", "hosted"],
  ["OPENROUTER_MODEL", "paid"],
  ["OPENROUTER_BASE_URL", "https://example.com"],
])("refuses a change to %s before asking the provider", async (key, value) => {
  bindings.set(key, value);
  await expect(freePromptAnswer("What is it?")).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  expect(generateText).not.toHaveBeenCalled();
});
it("never saves an empty answer or exposes provider errors", async () => {
  generateText.mockRejectedValueOnce(new Error("sensitive provider message"));
  await expect(freePromptAnswer("Any tips?")).rejects.toThrow(
    "UPSTREAM_UNAVAILABLE",
  );
  generateText.mockResolvedValueOnce({ text: " " });
  await expect(freePromptAnswer("Any tips?")).rejects.toThrow(
    "UPSTREAM_UNAVAILABLE",
  );
});

it("separates neutral mentions, links, and branded prompts", () => {
  expect(
    inspectPromptAnswer(
      "Any courses?",
      "See Acme or https://help.acme.org/page.",
      "Acme",
      "acme.org",
    ),
  ).toEqual({
    branded: false,
    mentioned: true,
    linked: true,
    domains: ["help.acme.org"],
  });
  expect(
    inspectPromptAnswer(
      "How does Acme work?",
      "https://acme.org.example.com https://user@acme.org https://localhost",
      "Acme",
      "acme.org",
    ),
  ).toEqual({
    branded: true,
    mentioned: false,
    linked: false,
    domains: ["acme.org.example.com"],
  });
});
