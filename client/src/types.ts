export type Property = { type: "string"; description: string; enum?: string[] };
export type Tool = {
  name: string;
  description: string;
  parameters: { properties: Record<string, Property>; required?: string[] };
};
export type Scenario = {
  label: string;
  role: string;
  caller: string;
  tool: string;
  args: Record<string, string>;
  ok: boolean;
  errorCode?: string;
  absent?: string;
};
export type Result = { ok: boolean; error?: { code: string; message: string } };
