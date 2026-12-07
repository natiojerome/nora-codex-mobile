// Profile/key lifecycle now exercises the shared broker and actual MCP SDK fixture.
process.argv.push("--unified");
await import("./mcp-connections.mjs");
