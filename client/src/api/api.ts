import type { Result, Tool } from "../types";

export async function fetchTools(): Promise<Tool[]> {
  const response = await fetch("/tools");
  if (!response.ok) throw new Error("Could not load tool definitions.");
  return ((await response.json()) as { tools: Tool[] }).tools;
}

export async function invokeTool(
  tool: string,
  body: unknown,
): Promise<{ result: Result & Record<string, unknown> }> {
  const response = await fetch(`/tools/${encodeURIComponent(tool)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return {
    result: (await response.json()) as Result & Record<string, unknown>,
  };
}

export async function resetData() {
  const response = await fetch("/reset", { method: "POST" });
  if (!response.ok) throw new Error("Reset request failed");
  return response.json();
}
