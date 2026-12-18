import { app } from "./src/app";
export { app } from "./src/app";
export { callTool } from "./src/lib/tools/tool-service";
export { resetData } from "./src/lib/data-store";
export { tools } from "./src/lib/tools/tool-definitions";

if (import.meta.main) {
  const server = Bun.serve({
    port: Number(Bun.env.PORT || 3000),
    fetch: app.fetch,
  });
  console.log(`Alcovia tools listening at ${server.url}`);
}
