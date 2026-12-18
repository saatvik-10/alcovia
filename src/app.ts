import { Hono } from 'hono';
import { ToolError } from './errors';
import { resetData } from './store';
import { tools } from './tool-definitions';
import { callTool } from './tools';

const root = `${import.meta.dir}/../..`;
export const app = new Hono();

app.get('/tools', (c) => c.json({ tools }));
app.post('/reset', async (c) => { await resetData(); return c.json({ ok: true, data: { reset: true } }); });
app.post('/tools/:toolName', async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { throw new ToolError('invalid_request', 'Request body must be valid JSON.'); }
  return c.json(await callTool(c.req.param('toolName'), body));
});
app.get('/', async (c) => {
  const page = Bun.file(`${root}/dist/index.html`);
  if (!await page.exists()) return c.text('Build the frontend with `bun run build` first.', 503);
  return c.html(await page.text());
});
app.get('/assets/:file', async (c) => {
  const filename = c.req.param('file');
  if (!/^[\w.-]+$/.test(filename)) return c.notFound();
  const asset = Bun.file(`${root}/dist/assets/${filename}`);
  if (!await asset.exists()) return c.notFound();
  return new Response(asset, { headers: { 'content-type': asset.type } });
});
app.get('/playground.html', (c) => c.redirect('/'));
app.notFound((c) => c.json({ ok: false, error: { code: 'not_found', message: 'Endpoint not found.' } }, 404));
app.onError((error, c) => {
  const known = error instanceof ToolError;
  return c.json({ ok: false, error: { code: known ? error.code : 'invalid_request', message: known ? error.message : 'The request could not be completed.' } }, known ? 400 : 500);
});
