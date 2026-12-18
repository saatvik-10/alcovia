import type { ToolDefinition, ToolProperty } from "../types";

const stringArg = (description: string): ToolProperty => ({
  type: "string",
  description,
});
const define = (
  name: string,
  description: string,
  properties: Record<string, ToolProperty>,
  required: string[] = [],
): ToolDefinition => ({
  name,
  description,
  parameters: {
    type: "object",
    properties,
    ...(required.length ? { required } : {}),
    additionalProperties: false,
  },
});

export const tools: ToolDefinition[] = [
  define(
    "list_students",
    "List students this caller may act for: a teen sees only themself, a parent sees linked children, and a coach sees assigned students. Filter by a partial name when useful.",
    { name: stringArg("Optional case-insensitive partial student name.") },
  ),
  define(
    "get_roadmap",
    "Get goals and milestones for an authorized student: teens may request themself, parents a linked child, and coaches an assigned student. Returns not_found when no roadmap exists.",
    { student_id: stringArg("ID of the student whose roadmap is requested.") },
    ["student_id"],
  ),
  define(
    "list_sessions",
    "List sessions for an authorized student: teen self, linked parent child, or coach-assigned student. Upcoming means scheduled after the dataset time in meta.json; past means the start time has passed. Internal mentor notes are never returned.",
    {
      student_id: stringArg("ID of the student."),
      status: {
        ...stringArg("Optional session filter."),
        enum: ["upcoming", "past"],
      },
    },
    ["student_id"],
  ),
  define(
    "get_progress",
    "Get progress entries for an authorized student: teen self, linked parent child, or coach-assigned student. Optional from/to bounds are inclusive YYYY-MM-DD dates.",
    {
      student_id: stringArg("ID of the student."),
      from: stringArg("Optional inclusive start date, YYYY-MM-DD."),
      to: stringArg("Optional inclusive end date, YYYY-MM-DD."),
    },
    ["student_id"],
  ),
  define(
    "search_faqs",
    "Search FAQ question and answer text by words; more recently updated matches rank first when scores tie. Internal FAQs are visible only to coaches. An empty result means no FAQ matched.",
    { query: stringArg("Words describing the question.") },
    ["query"],
  ),
  define(
    "reschedule_session",
    "Reschedule a future scheduled session for an authorized student (teen self, linked parent child, or coach-assigned student), with at least 12 hours before the current start and no more than 3 successful reschedules per student per calendar month. Supply a future ISO-8601 datetime with timezone. Past, cancelled, completed, or overlapping sessions are refused. This records the change but sends no message.",
    {
      session_id: stringArg("ID of the session."),
      new_datetime: stringArg(
        "New future ISO-8601 datetime with timezone offset.",
      ),
    },
    ["session_id", "new_datetime"],
  ),
  define(
    "escalate_to_coach",
    "Create a task for the assigned coach of an authorized student (teen self, linked parent child, or coach-assigned student). This records a task but sends no message.",
    {
      student_id: stringArg("ID of the student."),
      reason: stringArg("Short reason for escalation."),
      summary: stringArg("Context the coach needs to act."),
    },
    ["student_id", "reason", "summary"],
  ),
  define(
    "log_feedback",
    "Record feedback from the caller about an authorized student (teen self, linked parent child, or coach-assigned student). This records feedback but sends no message.",
    {
      student_id: stringArg("ID of the student."),
      text: stringArg("Feedback or complaint to record."),
    },
    ["student_id", "text"],
  ),
];
