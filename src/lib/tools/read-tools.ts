import { requireStudent } from "../../utils/access-control";
import { fail } from "../../utils/tool-error";
import { getData, now } from "../data-store";
import type { Args, Identity } from "../types";
import { clean, dateBound, normId, visibleSession } from "./tool-utils";

const ok = <T>(data: T) => ({ ok: true as const, data });

export function executeReadTool(toolName: string, user: Identity, args: Args) {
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
    default:
      return undefined;
  }
}
