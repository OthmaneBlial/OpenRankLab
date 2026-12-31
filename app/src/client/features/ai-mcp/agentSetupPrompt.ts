import updatePrompt from "./agentUpdatePrompt.md?raw";

export const agentUpdatePrompt = updatePrompt.trim();

export function getAgentSetupPrompt(origin: string) {
  return `Connect my own OpenRankLab instance to this MCP client.
Open ${origin}/settings/integrations and check the connection instructions.
Configure Streamable HTTP for website SEO at ${origin}/mcp and mobile ASO at ${origin}/aso/mcp.
Ask me to set OPENRANKLAB_MCP_TOKEN in my local credential manager. Reference that environment variable in the Authorization Bearer header. Never ask me to paste a secret into chat, a file in version control, or a command history.
List tools and confirm access with list_projects and list_tracked_apps. Do not spend credits, modify projects or grant other access.
For background on the original SEO tools see https://openseo.so/docs/mcp. Use only my own endpoints.`;
}
