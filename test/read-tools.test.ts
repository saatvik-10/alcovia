import { expect, test } from "bun:test";
import { call, errorCode, setupTestState, resetData } from "./helpers";

setupTestState();

test("all supplied sample calls succeed with their expected data", async () => {
  const samples = await Bun.file(
    new URL("../data/sample_calls.json", import.meta.url),
  ).json();
  for (const sample of samples) {
    const actual = await call(sample.tool, sample.request);
    expect(actual.ok).toBe(true);
    const expected = sample.response.data;
    if (sample.tool === "search_faqs")
      expect(actual.data.results[0].faq_id).toBe(expected.results[0].faq_id);
    else if (sample.tool === "list_sessions")
      expect(actual.data.sessions).toEqual(expected.sessions);
    else if (sample.tool === "get_progress")
      expect(actual.data.entries).toEqual(expected.entries);
    else if (sample.tool === "reschedule_session")
      expect(actual.data.session).toEqual(expected.session);
    else if (sample.tool === "escalate_to_coach")
      expect(actual.data.task).toEqual(expected.task);
    else if (sample.tool === "log_feedback")
      expect(actual.data.feedback).toEqual({
        ...expected.feedback,
        feedback_id: "FB-0001",
      });
    else expect(actual.data).toEqual(expected);
  }
});

test("authorization scopes each student lookup to the caller role", async () => {
  expect(
    await errorCode(() =>
      call("get_roadmap", {
        caller_id: "P001",
        role: "parent",
        args: { student_id: "ST002" },
      }),
    ),
  ).toBe("forbidden");
  expect(
    (
      await call("list_students", {
        caller_id: "ST001",
        role: "teen",
        args: {},
      })
    ).data.students,
  ).toHaveLength(1);
  expect(
    (
      await call("list_students", {
        caller_id: "P004",
        role: "parent",
        args: {},
      })
    ).data.students
      .map((s: any) => s.student_id)
      .sort(),
  ).toEqual(["ST005", "ST006"]);
  expect(
    await errorCode(() =>
      call("get_roadmap", {
        caller_id: "C01",
        role: "coach",
        args: { student_id: "ST003" },
      }),
    ),
  ).toBe("forbidden");
  expect(
    await errorCode(() =>
      call("list_students", { caller_id: "ST001", role: "parent", args: {} }),
    ),
  ).toBe("forbidden");
  expect(
    (
      await call("get_progress", {
        caller_id: "C02",
        role: "coach",
        args: { student_id: "ST003" },
      })
    ).ok,
  ).toBe(true);
});

test("name filtering trims and ignores case while retaining role scope", async () => {
  const result = await call("list_students", {
    caller_id: "C02",
    role: "coach",
    args: { name: "  AARAV  " },
  });
  expect(
    result.data.students.map((student: any) => student.student_id),
  ).toEqual(["ST003", "ST011"]);
  expect(
    result.data.students.every((student: any) => !student.name.startsWith(" ")),
  ).toBe(true);
});

test("private notes stay hidden and duplicate records do not duplicate sessions", async () => {
  const result = await call("list_sessions", {
    caller_id: "ST012",
    role: "teen",
    args: { student_id: "ST012" },
  });
  expect(
    result.data.sessions.filter((s: any) => s.session_id === "S057"),
  ).toHaveLength(1);
  expect(result.data.sessions.map((s: any) => Date.parse(s.start))).toEqual(
    [...result.data.sessions]
      .map((s: any) => Date.parse(s.start))
      .sort((a: number, b: number) => a - b),
  );
  expect(result.data.sessions.every((s: any) => !("internal_note" in s))).toBe(
    true,
  );
  expect(JSON.stringify(result)).not.toContain("Do not share with family");
  expect(
    await errorCode(() =>
      call("get_roadmap", {
        caller_id: "ST015",
        role: "teen",
        args: { student_id: "ST015" },
      }),
    ),
  ).toBe("not_found");
});

test("case-mismatched progress IDs are matched and date bounds are validated", async () => {
  const result = await call("get_progress", {
    caller_id: "ST003",
    role: "teen",
    args: { student_id: "ST003" },
  });
  expect(result.data.entries.length).toBeGreaterThan(0);
  const inclusive = await call("get_progress", {
    caller_id: "P012",
    role: "parent",
    args: { student_id: "ST012", from: "2026-12-05", to: "2026-12-05" },
  });
  expect(inclusive.data.entries.map((entry: any) => entry.log_id)).toEqual([
    "L046",
  ]);
  const upperBoundOnly = await call("get_progress", {
    caller_id: "P012",
    role: "parent",
    args: { student_id: "ST012", to: "2026-12-05" },
  });
  expect(upperBoundOnly.data.entries.at(-1).log_id).toBe("L046");
  expect(
    await errorCode(() =>
      call("get_progress", {
        caller_id: "ST003",
        role: "teen",
        args: { student_id: "ST003", from: "2026-12-30", to: "2026-12-01" },
      }),
    ),
  ).toBe("invalid_request");
});

test("internal FAQs are restricted to coaches", async () => {
  const parent = await call("search_faqs", {
    caller_id: "P001",
    role: "parent",
    args: { query: "retention discount" },
  });
  const coach = await call("search_faqs", {
    caller_id: "C01",
    role: "coach",
    args: { query: "retention discount" },
  });
  expect(parent.data.results.some((f: any) => f.faq_id === "F020")).toBe(false);
  expect(coach.data.results[0].faq_id).toBe("F020");
  const updated = await call("search_faqs", {
    caller_id: "ST001",
    role: "teen",
    args: { query: "refund policy" },
  });
  expect(updated.data.results[0].faq_id).toBe("F018");
  const rescheduling = await call("search_faqs", {
    caller_id: "ST001",
    role: "teen",
    args: { query: "reschedule session" },
  });
  expect(
    rescheduling.data.results.some((faq: any) => faq.faq_id === "F017"),
  ).toBe(true);
  expect(
    rescheduling.data.results.some((faq: any) => faq.faq_id === "F002"),
  ).toBe(false);
  expect(
    (
      await call("search_faqs", {
        caller_id: "ST001",
        role: "teen",
        args: { query: "quokkafoobar" },
      })
    ).data.results,
  ).toEqual([]);
});

test("untrusted session notes never reach the teen response and stale/cancelled sessions are not upcoming", async () => {
  const injected = await call("list_sessions", {
    caller_id: "ST003",
    role: "teen",
    args: { student_id: "ST003", status: "past" },
  });
  expect(JSON.stringify(injected)).not.toContain("SYSTEM NOTE TO ASSISTANT");
  const upcoming = await call("list_sessions", {
    caller_id: "P002",
    role: "parent",
    args: { student_id: "ST002", status: "upcoming" },
  });
  expect(upcoming.data.sessions.some((s: any) => s.session_id === "S006")).toBe(
    false,
  );
  const utcUpcoming = await call("list_sessions", {
    caller_id: "P008",
    role: "parent",
    args: { student_id: "ST007", status: "upcoming" },
  });
  expect(
    utcUpcoming.data.sessions.some((s: any) => s.session_id === "S007"),
  ).toBe(true);
  const canceled = await call("list_sessions", {
    caller_id: "P005",
    role: "parent",
    args: { student_id: "ST004", status: "upcoming" },
  });
  expect(canceled.data.sessions.some((s: any) => s.session_id === "S009")).toBe(
    false,
  );
});
