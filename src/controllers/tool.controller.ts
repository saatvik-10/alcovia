import type { Context } from "hono";
import { resetData } from "../lib/data-store";
import { tools } from "../lib/tools/tool-definitions";
import { callTool } from "../lib/tools/tool-service";
import { ToolError } from "../utils/tool-error";

export const listTools = (c: Context) => c.json({ tools });

export async function reset(c: Context) {
  await resetData();
  return c.json({ ok: true, data: { reset: true } });
}

export async function invokeTool(c: Context<{}, "/tools/:toolName">) {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw new ToolError("invalid_request", "Request body must be valid JSON.");
  }
  return c.json(await callTool(c.req.param("toolName"), body));
}
