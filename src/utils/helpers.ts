import { afterAll, beforeEach } from "bun:test";
import { callTool, resetData } from "../../server";
export { resetData };

export type ToolResponse = {
  ok: boolean;
  data: any;
  error?: { code: string; message: string };
};

export const call = (tool: string, body: unknown) =>
  callTool(tool, body) as Promise<ToolResponse>;

export async function errorCode(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    return (error as { code?: string }).code;
  }
}

export function setupTestState() {
  beforeEach(() => resetData());
  afterAll(() => resetData());
}
