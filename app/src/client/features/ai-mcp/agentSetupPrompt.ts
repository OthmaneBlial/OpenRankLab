import updatePrompt from "./agentUpdatePrompt.md?raw";

export const agentUpdatePrompt = updatePrompt.trim();

export function getAgentSetupPrompt(origin: string) {
  return `Connect my own OpenRankLab instance to this MCP client.
Open ${origin}/ai and check the connection instructions.
Configure Streamable HTTP for website SEO at ${origin}/mcp and mobile ASO at ${origin}/aso/mcp.
Ask me to retrieve the dedicated MCP key with npm run access -- mcp from my installation, then set OPENRANKLAB_MCP_TOKEN in my credential manager. Use no other key. Reference that environment variable in the Authorization Bearer header. Never ask me to paste a secret into chat, a file in version control, or a command history.
List tools and confirm access with list_projects and list_tracked_apps. Do not spend credits, modify projects or grant other access.
Use only my own endpoints and keep any existing connections unchanged. If this client lacks Bearer header support, stop and explain the limitation.`;
}
