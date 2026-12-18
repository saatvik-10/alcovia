import { identity } from "../../utils/access-control";
import { fail } from "../../utils/tool-error";
import { executeActionTool } from "./action-tools";
import { tools } from "./tool-definitions";
import { executeReadTool } from "./read-tools";
import type { Args, Role } from "../types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const validId = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const roles: Role[] = ["teen", "parent", "coach"];

export async function callTool(toolName: string, body: unknown) {
  if (!isRecord(body))
    return fail(
      "invalid_request",
      "caller_id, a valid role, and args object are required.",
    );
  const { caller_id: callerId, role, args: rawArgs } = body;
  if (
    !validId(callerId) ||
    typeof role !== "string" ||
    !roles.includes(role as Role) ||
    !isRecord(rawArgs)
  )
    return fail(
      "invalid_request",
      "caller_id, a valid role, and args object are required.",
    );

  const definition = tools.find((entry) => entry.name === toolName);
  if (!definition) return fail("not_found", "Unknown tool.");
  const args: Args = {};
  for (const [key, value] of Object.entries(rawArgs)) {
    if (!definition.parameters.properties[key] || typeof value !== "string")
      return fail("invalid_request", `Invalid argument: ${key}.`);
    args[key] = value;
  }
  for (const key of definition.parameters.required || []) {
    if (!validId(args[key]))
      return fail("invalid_request", `${key} is required.`);
  }

  const user = identity(callerId, role as Role);
  return (
    (await executeReadTool(toolName, user, args)) ??
    executeActionTool(toolName, user, args)
  );
}
