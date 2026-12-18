import { Hono } from "hono";
import { resetData } from "../lib/data-store";
import { tools } from "../lib/tool-definitions";
import { callTool } from "../lib/tool-service";
import { ToolError } from "../utils/tool-error";

export const toolRoutes = new Hono();

toolRoutes.get("/tools", (c) => c.json({ tools }));
toolRoutes.post("/reset", async (c) => {
  await resetData();
  return c.json({ ok: true, data: { reset: true } });
});
toolRoutes.post("/tools/:toolName", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw new ToolError("invalid_request", "Request body must be valid JSON.");
  }
  return c.json(await callTool(c.req.param("toolName"), body));
});
