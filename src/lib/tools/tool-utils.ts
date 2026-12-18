import { fail } from "../../utils/tool-error";
import type { Session } from "../types";

export const clean = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";
export const normId = (id: string) => id.trim().toUpperCase();

export function visibleSession(session: Session) {
  return {
    session_id: session.session_id,
    student_id: session.student_id,
    type: session.type,
    mentor_name: session.mentor_name,
    start: session.start,
    duration_min: session.duration_min,
    status: session.status,
    summary: session.summary_for_family || null,
  };
}

export function dateBound(value: string | undefined, name: string) {
  if (value === undefined) return undefined;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ||
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value
  ) {
    return fail("invalid_request", `${name} must be a valid YYYY-MM-DD date.`);
  }
  return value;
}
