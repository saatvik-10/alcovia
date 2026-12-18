import { Hono } from "hono";

const root = `${import.meta.dir}/../..`;
export const playgroundRoutes = new Hono();

playgroundRoutes.get("/", async (c) => {
  const page = Bun.file(`${root}/dist/index.html`);
  if (!(await page.exists()))
    return c.text("Build the frontend with `bun run build` first.", 503);
  return c.html(await page.text());
});
playgroundRoutes.get("/assets/:file", async (c) => {
  const filename = c.req.param("file");
  if (!/^[\w.-]+$/.test(filename)) return c.notFound();
  const asset = Bun.file(`${root}/dist/assets/${filename}`);
  if (!(await asset.exists())) return c.notFound();
  return new Response(asset, { headers: { "content-type": asset.type } });
});
playgroundRoutes.get("/playground.html", (c) => c.redirect("/"));
