import { btnClass, CopyButton } from "@/client/components/optic";
import { captureClientEvent } from "@/client/lib/posthog";

export const AGENT_SETUP_DOCS_URL = "/ai";

export const AGENT_SETUP_DESCRIPTION =
  "Copy this prompt into Claude Code, Codex or another MCP client. You’ll enter your dedicated key privately.";

export function AgentSetupPanel({ prompt }: { prompt: string }) {
  return (
    <div className="mt-6 flex flex-col gap-3">
      <p className="o-auth-text">{AGENT_SETUP_DESCRIPTION}</p>
      <CopyButton
        size="md"
        value={prompt}
        label="Copy setup prompt"
        successMessage="Setup prompt copied"
        onCopy={() => captureClientEvent("onboarding:setup_prompt_copy")}
      />
      <a href={AGENT_SETUP_DOCS_URL} className={btnClass("quiet")}>
        Manual setup
      </a>
    </div>
  );
}
