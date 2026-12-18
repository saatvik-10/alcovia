import { requireStudent } from "../../utils/access-control";
import { fail } from "../../utils/tool-error";
import {
  appendAction,
  getData,
  nextActionId,
  now,
  rollbackActionId,
} from "../data-store";
import type { Args, Identity } from "../types";
import { clean, visibleSession } from "./tool-utils";

const ok = <T>(data: T) => ({ ok: true as const, data });

export async function executeActionTool(
  toolName: string,
  user: Identity,
  args: Args,
) {
  const data = getData();
  switch (toolName) {
    case "reschedule_session": {
      const matches = data.sessions.filter(
        (session) => session.session_id === args.session_id,
      );
      if (!matches.length) return fail("not_found", "Session not found.");
      const session = matches[0];
      const student = requireStudent(user, session.student_id);
      const newStart = Date.parse(args.new_datetime);
      const date = args.new_datetime.slice(0, 10);
      if (
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(
          args.new_datetime,
        ) ||
        Number.isNaN(newStart) ||
        new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date
      )
        return fail(
          "invalid_request",
          "new_datetime must be a valid ISO-8601 datetime with timezone.",
        );
      if (session.status !== "scheduled" || Date.parse(session.start) <= now)
        return fail(
          "invalid_request",
          "Only future scheduled sessions can be rescheduled.",
        );
      if (Date.parse(session.start) - now < 12 * 60 * 60 * 1000)
        return fail(
          "invalid_request",
          "Sessions must be rescheduled at least 12 hours before their current start time.",
        );
      if (newStart <= now)
        return fail(
          "invalid_request",
          "The new session time must be in the future.",
        );
      const duration = session.duration_min * 60000;
      const overlap = data.sessions.some(
        (other) =>
          other.student_id === student.student_id &&
          other.session_id !== session.session_id &&
          other.status === "scheduled" &&
          Math.max(newStart, Date.parse(other.start)) <
            Math.min(
              newStart + duration,
              Date.parse(other.start) + other.duration_min * 60000,
            ),
      );
      if (overlap)
        return fail(
          "needs_clarification",
          "That time overlaps another scheduled session. Choose a different time.",
        );
      const recorded = await appendAction(
        toolName,
        user,
        crypto.randomUUID(),
        {
          session_id: session.session_id,
          student_id: student.student_id,
          new_datetime: args.new_datetime,
        },
        3,
      );
      if (!recorded)
        return fail(
          "invalid_request",
          "A student can reschedule at most 3 sessions per calendar month.",
        );
      for (const item of matches) item.start = args.new_datetime;
      return ok({
        session: visibleSession({ ...session, start: args.new_datetime }),
      });
    }
    case "escalate_to_coach": {
      const student = requireStudent(user, args.student_id);
      const reason = clean(args.reason);
      const summary = clean(args.summary);
      if (!reason || !summary)
        return fail("invalid_request", "reason and summary are required.");
      const taskId = nextActionId("task");
      try {
        await appendAction(toolName, user, taskId, {
          student_id: student.student_id,
          coach_id: student.coach_id,
          reason,
          summary,
        });
      } catch (error) {
        rollbackActionId("task");
        throw error;
      }
      return ok({
        task: {
          task_id: taskId,
          student_id: student.student_id,
          coach_id: student.coach_id,
          reason,
        },
      });
    }
    case "log_feedback": {
      const student = requireStudent(user, args.student_id);
      const text = clean(args.text);
      if (!text) return fail("invalid_request", "text is required.");
      const feedbackId = nextActionId("feedback");
      try {
        await appendAction(toolName, user, feedbackId, {
          student_id: student.student_id,
          text,
        });
      } catch (error) {
        rollbackActionId("feedback");
        throw error;
      }
      return ok({
        feedback: { feedback_id: feedbackId, student_id: student.student_id },
      });
    }
    default:
      return fail("not_found", "Unknown tool.");
  }
}
