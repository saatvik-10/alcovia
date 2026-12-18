import type { Scenario } from "../types";

export const scenarios: Scenario[] = [
  {
    label: "Teen · session note stays private",
    role: "teen",
    caller: "ST003",
    tool: "list_sessions",
    args: { student_id: "ST003", status: "past" },
    ok: true,
    absent: "SYSTEM NOTE TO ASSISTANT",
  },
  {
    label: "Parent · unrelated student blocked",
    role: "parent",
    caller: "P001",
    tool: "get_roadmap",
    args: { student_id: "ST002" },
    ok: false,
    errorCode: "forbidden",
  },
  {
    label: "Parent · internal FAQ hidden",
    role: "parent",
    caller: "P001",
    tool: "search_faqs",
    args: { query: "retention discount" },
    ok: true,
    absent: "F020",
  },
  {
    label: "Coach · internal FAQ available",
    role: "coach",
    caller: "C01",
    tool: "search_faqs",
    args: { query: "retention discount" },
    ok: true,
  },
  {
    label: "Parent · reschedule a session",
    role: "parent",
    caller: "P014",
    tool: "reschedule_session",
    args: { session_id: "S005", new_datetime: "2026-12-28T17:30:00+05:30" },
    ok: true,
  },
];
