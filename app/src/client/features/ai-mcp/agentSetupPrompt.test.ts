import { describe, expect, it } from "vitest";
import { getAgentSetupPrompt } from "./agentSetupPrompt";

describe("agent setup prompt", () => {
  it("keeps both MCP servers on this installation and requests a separate key", () => {
    const prompt = getAgentSetupPrompt("https://example.com");
    expect(prompt).toContain("https://example.com/mcp");
    expect(prompt).toContain("https://example.com/ai");
    expect(prompt).not.toContain("https://app.openseo.so");
    expect(prompt).toContain("https://example.com/aso/mcp");
    expect(prompt).toContain("npm run access -- mcp");
    expect(prompt).not.toContain("internal: true");
  });
});
