import { identity, requireStudent } from "../utils/access-control";
import { fail } from "../utils/tool-error";
import { tools } from "./tool-definitions";
import {
  appendAction,
  getData,
  nextActionId,
  now,
  rollbackActionId,
} from "./data-store";
import type { Args, Identity, Role, Session } from "./types";

const ok = <T>(data: T) => ({ ok: true as const, data });
const clean = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";
const validId = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const normId = (id: string) => id.trim().toUpperCase();

function visibleSession(session: Session) {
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

function dateBound(value: string | undefined, name: string) {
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

async function execute(toolName: string, user: Identity, args: Args) {
  const data = getData();
  switch (toolName) {
    case "list_students": {
      const name = clean(args.name).toLocaleLowerCase();
      const students =
        user.role === "teen"
          ? data.students.filter((student) => student.student_id === user.id)
          : user.role === "parent"
            ? data.students.filter((student) =>
                student.parent_ids.includes(user.id),
              )
            : data.students.filter((student) => student.coach_id === user.id);
      return ok({
        students: students
          .filter(
            (student) =>
              !name || student.name.trim().toLocaleLowerCase().includes(name),
          )
          .map(
            ({ student_id, name: studentName, grade, coach_id, status }) => ({
              student_id,
              name: studentName.trim(),
              grade,
              coach_id,
              status,
            }),
          ),
      });
    }
    case "get_roadmap": {
      const student = requireStudent(user, args.student_id);
      const roadmap = data.roadmaps.find(
        (entry) => entry.student_id === student.student_id,
      );
      if (!roadmap)
        return fail("not_found", "No roadmap exists for this student.");
      return ok(roadmap);
    }
    case "list_sessions": {
      const student = requireStudent(user, args.student_id);
      if (
        args.status !== undefined &&
        !["upcoming", "past"].includes(args.status)
      )
        return fail("invalid_request", "status must be upcoming or past.");
      const seen = new Set<string>();
      const sessions = data.sessions
        .filter((session) => {
          if (
            session.student_id !== student.student_id ||
            seen.has(session.session_id)
          )
            return false;
          seen.add(session.session_id);
          const starts = Date.parse(session.start);
          if (args.status === "upcoming")
            return session.status === "scheduled" && starts > now;
          if (args.status === "past") return starts <= now;
          return true;
        })
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
      return ok({ sessions: sessions.map(visibleSession) });
    }
    case "get_progress": {
      const student = requireStudent(user, args.student_id);
      const from = dateBound(args.from, "from");
      const to = dateBound(args.to, "to");
      if (from && to && from > to)
        return fail("invalid_request", "from must be on or before to.");
      const entries = data.progress
        .filter(
          (entry) =>
            normId(entry.student_id) === student.student_id &&
            (!from || entry.date >= from) &&
            (!to || entry.date <= to),
        )
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) || a.log_id.localeCompare(b.log_id),
        )
        .map(({ log_id, date, text }) => ({
          log_id,
          student_id: student.student_id,
          date,
          text,
        }));
      return ok({ entries });
    }
    case "search_faqs": {
      const query = clean(args.query).toLocaleLowerCase();
      if (!query) return fail("invalid_request", "query is required.");
      const terms = [
        ...new Set(query.split(/\W+/).filter((word) => word.length > 1)),
      ];
      const latestFaqs = new Map<string, (typeof data.faqs)[number]>();
      for (const faq of data.faqs) {
        if (faq.audience === "internal" && user.role !== "coach") continue;
        const key = `${faq.audience}:${faq.question.trim().toLocaleLowerCase().replace(/\s+/g, " ")}`;
        const current = latestFaqs.get(key);
        if (!current || faq.updated_at > current.updated_at)
          latestFaqs.set(key, faq);
      }
      const results = [...latestFaqs.values()]
        .map((faq) => {
          const text = `${faq.question} ${faq.answer}`.toLocaleLowerCase();
          const score = terms.reduce(
            (count, term) => count + (text.includes(term) ? 1 : 0),
            0,
          );
          return { faq, score };
        })
        .filter(({ score }) => score > 0)
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.faq.updated_at.localeCompare(a.faq.updated_at),
        )
        .map(({ faq }) => ({
          faq_id: faq.faq_id,
          question: faq.question,
          answer: faq.answer,
          updated_at: faq.updated_at,
        }));
      return ok({ results });
    }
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

const roles: Role[] = ["teen", "parent", "coach"];
export async function callTool(toolName: string, body: unknown) {
  if (!isRecord(body))
    return fail(
      "invalid_request",
      "caller_id, a valid role, and args object are required.",
    );
  const callerId = body.caller_id;
  const role = body.role;
  const rawArgs = body.args;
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
  return execute(toolName, identity(callerId, role as Role), args);
}
