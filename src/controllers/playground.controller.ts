import type { Context } from "hono";

const root = `${import.meta.dir}/../..`;

export async function servePlayground(c: Context) {
  const page = Bun.file(`${root}/dist/index.html`);
  if (!(await page.exists()))
    return c.text("Build the frontend with `bun run build` first.", 503);
  return c.html(await page.text());
}

export async function serveAsset(c: Context<{}, "/assets/:file">) {
  const filename = c.req.param("file");
  if (!/^[\w.-]+$/.test(filename)) return c.notFound();
  const asset = Bun.file(`${root}/dist/assets/${filename}`);
  if (!(await asset.exists())) return c.notFound();
  return new Response(asset, { headers: { "content-type": asset.type } });
}

export const redirectPlayground = (c: Context) => c.redirect("/");
