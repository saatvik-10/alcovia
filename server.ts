import { app } from './src/backend/app';
export { app } from './src/backend/app';
export { callTool } from './src/backend/tools';
export { resetData } from './src/backend/store';
export { tools } from './src/backend/tool-definitions';

if (import.meta.main) {
  const server = Bun.serve({ port: Number(Bun.env.PORT || 3000), fetch: app.fetch });
  console.log(`Alcovia tools listening at ${server.url}`);
}
