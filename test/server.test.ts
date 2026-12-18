import { test, beforeEach, afterAll, expect } from "bun:test";
import { app, callTool, resetData, tools } from "../server.ts";

beforeEach(() => resetData());
afterAll(() => resetData());
type ToolResponse = {
  ok: boolean;
  data: any;
  error?: { code: string; message: string };
};
const call = (tool: string, body: unknown) =>
  callTool(tool, body) as Promise<ToolResponse>;
async function errorCode(
  run: () => Promise<unknown>,
): Promise<string | undefined> {
  try {
    await run();
  } catch (error) {
    return (error as { code?: string }).code;
  }
}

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

test("refused or overlapping reschedules do not mutate sessions or append actions", async () => {
  const stale = {
    caller_id: "P002",
    role: "parent",
    args: { session_id: "S006", new_datetime: "2026-12-28T17:30:00+05:30" },
  };
  const cancelled = {
    caller_id: "P005",
    role: "parent",
    args: { session_id: "S009", new_datetime: "2026-12-28T17:30:00+05:30" },
  };
  const overlap = {
    caller_id: "P014",
    role: "parent",
    args: { session_id: "S005", new_datetime: "2026-12-26T18:15:00+05:30" },
  };
  const invalidDate = {
    caller_id: "P014",
    role: "parent",
    args: { session_id: "S005", new_datetime: "2026-02-30T17:30:00+05:30" },
  };
  const noZone = {
    caller_id: "P014",
    role: "parent",
    args: { session_id: "S005", new_datetime: "2026-12-28T17:30" },
  };
  const atNow = {
    caller_id: "P014",
    role: "parent",
    args: { session_id: "S005", new_datetime: "2026-12-21T10:00:00+05:30" },
  };
  const unrelated = { ...stale, caller_id: "P001", args: stale.args };
  expect(await errorCode(() => call("reschedule_session", stale))).toBe(
    "invalid_request",
  );
  expect(await errorCode(() => call("reschedule_session", cancelled))).toBe(
    "invalid_request",
  );
  expect(await errorCode(() => call("reschedule_session", overlap))).toBe(
    "needs_clarification",
  );
  expect(await errorCode(() => call("reschedule_session", invalidDate))).toBe(
    "invalid_request",
  );
  expect(await errorCode(() => call("reschedule_session", noZone))).toBe(
    "invalid_request",
  );
  expect(await errorCode(() => call("reschedule_session", atNow))).toBe(
    "invalid_request",
  );
  expect(await errorCode(() => call("reschedule_session", unrelated))).toBe(
    "forbidden",
  );
  expect(await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text()).toBe(
    "",
  );
  const unchanged = await call("list_sessions", {
    caller_id: "ST014",
    role: "teen",
    args: { student_id: "ST014", status: "upcoming" },
  });
  expect(
    unchanged.data.sessions.find((s: any) => s.session_id === "S005").start,
  ).toBe("2026-12-29T16:30:00+05:30");
});

test("rescheduling requires 12 hours of notice", async () => {
  const request = {
    caller_id: "P008",
    role: "parent",
    args: { session_id: "S007", new_datetime: "2026-12-22T10:00:00+05:30" },
  };
  expect(await errorCode(() => call("reschedule_session", request))).toBe(
    "invalid_request",
  );
  expect(await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text()).toBe(
    "",
  );
  const unchanged = await call("list_sessions", {
    caller_id: "P008",
    role: "parent",
    args: { student_id: "ST007", status: "upcoming" },
  });
  expect(
    unchanged.data.sessions.find((s: any) => s.session_id === "S007").start,
  ).toBe("2026-12-21T06:00:00Z");
});

test("the 12-hour notice boundary accepts +1 second and rejects -1 second", async () => {
  const request = (new_datetime: string) => ({
    caller_id: "P014",
    role: "parent",
    args: { session_id: "S005", new_datetime },
  });
  expect((await call("reschedule_session", request("2026-12-21T22:00:01+05:30"))).ok).toBe(true);
  expect((await call("reschedule_session", request("2026-12-23T17:30:00+05:30"))).ok).toBe(true);

  await resetData();
  expect((await call("reschedule_session", request("2026-12-21T21:59:59+05:30"))).ok).toBe(true);
  expect(await errorCode(() => call("reschedule_session", request("2026-12-23T17:30:00+05:30")))).toBe("invalid_request");
});

test("a student can reschedule only three times in the dataset's current month", async () => {
  const dates = ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"];
  const results = await Promise.all(
    dates.map(async (day) => {
      try {
        return await call("reschedule_session", {
          caller_id: "P014",
          role: "parent",
          args: { session_id: "S005", new_datetime: `${day}T17:30:00+05:30` },
        });
      } catch (error) {
        return {
          ok: false,
          error: { code: (error as { code?: string }).code },
        };
      }
    }),
  );
  expect(results.filter((result) => result.ok)).toHaveLength(3);
  expect(
    results.filter((result) => result.error?.code === "invalid_request"),
  ).toHaveLength(1);
  const rows = (
    await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text()
  )
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(
    rows.filter(
      (row: any) =>
        row.tool === "reschedule_session" && row.student_id === "ST014",
    ),
  ).toHaveLength(3);
  const finalSession = await call("list_sessions", {
    caller_id: "ST014",
    role: "teen",
    args: { student_id: "ST014", status: "upcoming" },
  });
  expect(dates.slice(0, 3).map((day) => `${day}T17:30:00+05:30`)).toContain(
    finalSession.data.sessions.find((s: any) => s.session_id === "S005").start,
  );
});

test("successful action calls get unique IDs, correct coach routing, and one log row each", async () => {
  const taskArgs = {
    student_id: "ST009",
    reason: "mentor_change",
    summary: "Please review the requested mentor change.",
  };
  const task1 = await call("escalate_to_coach", {
    caller_id: "P009",
    role: "parent",
    args: taskArgs,
  });
  const task2 = await call("escalate_to_coach", {
    caller_id: "P009",
    role: "parent",
    args: taskArgs,
  });
  const feedback1 = await call("log_feedback", {
    caller_id: "ST009",
    role: "teen",
    args: { student_id: "ST009", text: "Please make the workshop slower." },
  });
  const feedback2 = await call("log_feedback", {
    caller_id: "ST009",
    role: "teen",
    args: { student_id: "ST009", text: "Please add an example." },
  });
  expect(task1.data.task).toEqual({
    task_id: "T-0001",
    student_id: "ST009",
    coach_id: "C02",
    reason: "mentor_change",
  });
  expect(task2.data.task.task_id).toBe("T-0002");
  expect(feedback1.data.feedback.feedback_id).toBe("FB-0001");
  expect(feedback2.data.feedback.feedback_id).toBe("FB-0002");
  const rows = (
    await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text()
  )
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(rows).toHaveLength(4);
  expect(
    rows
      .filter((row: any) => row.tool === "escalate_to_coach")
      .every((row: any) => row.coach_id === "C02"),
  ).toBe(true);
  await resetData();
  expect(
    (
      await call("escalate_to_coach", {
        caller_id: "P009",
        role: "parent",
        args: taskArgs,
      })
    ).data.task.task_id,
  ).toBe("T-0001");
});

test("rescheduling is persisted and reset restores source data", async () => {
  const request = {
    caller_id: "P014",
    role: "parent",
    args: { session_id: "S005", new_datetime: "2026-12-28T17:30:00+05:30" },
  };
  expect((await call("reschedule_session", request)).ok).toBe(true);
  expect(
    (
      await call("list_sessions", {
        caller_id: "ST014",
        role: "teen",
        args: { student_id: "ST014", status: "upcoming" },
      })
    ).data.sessions.find((s: any) => s.session_id === "S005").start,
  ).toBe(request.args.new_datetime);
  expect(
    await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text(),
  ).toContain("reschedule_session");
  await resetData();
  expect(
    (
      await call("list_sessions", {
        caller_id: "ST014",
        role: "teen",
        args: { student_id: "ST014", status: "upcoming" },
      })
    ).data.sessions.find((s: any) => s.session_id === "S005").start,
  ).toBe("2026-12-29T16:30:00+05:30");
  expect(await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text()).toBe(
    "",
  );
});

test("POST /reset clears action state through the HTTP route", async () => {
  await call("reschedule_session", {
    caller_id: "P014",
    role: "parent",
    args: { session_id: "S005", new_datetime: "2026-12-28T17:30:00+05:30" },
  });
  const response = await app.request("/reset", { method: "POST" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true, data: { reset: true } });
  const after = await call("list_sessions", {
    caller_id: "ST014",
    role: "teen",
    args: { student_id: "ST014", status: "upcoming" },
  });
  expect(after.data.sessions.find((session: any) => session.session_id === "S005").start)
    .toBe("2026-12-29T16:30:00+05:30");
  expect(await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text()).toBe("");
});

test("tool catalogue exposes argument schemas and rejects invalid argument types", async () => {
  expect(tools).toHaveLength(8);
  expect(
    tools.every(
      (entry) =>
        entry.name &&
        entry.description &&
        entry.parameters.type === "object" &&
        entry.parameters.properties,
    ),
  ).toBe(true);
  expect(
    tools.find((entry) => entry.name === "list_students")!.description,
  ).toContain("teen");
  expect(
    tools.find((entry) => entry.name === "list_students")!.description,
  ).toContain("parent");
  expect(
    tools.find((entry) => entry.name === "list_students")!.description,
  ).toContain("coach");
  expect(
    tools.find((entry) => entry.name === "list_sessions")!.description,
  ).toContain("Internal mentor notes are never returned");
  expect(
    tools.find((entry) => entry.name === "reschedule_session")!.description,
  ).toContain("overlapping");
  expect(
    tools.find((entry) => entry.name === "search_faqs")!.description,
  ).toContain("Internal FAQs are visible only to coaches");
  expect(
    await errorCode(() =>
      call("get_progress", {
        caller_id: "ST001",
        role: "teen",
        args: { student_id: "ST001", from: 12 },
      }),
    ),
  ).toBe("invalid_request");
});

test("Fetch handler returns the documented HTTP envelopes", async () => {
  const catalog = await app.request("/tools");
  expect(catalog.status).toBe(200);
  expect((await catalog.json()).tools).toHaveLength(8);

  const result = await app.request("/tools/get_roadmap", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      caller_id: "ST001",
      role: "teen",
      args: { student_id: "ST001" },
    }),
  });
  expect(result.status).toBe(200);
  expect((await result.json()).data.student_id).toBe("ST001");

  const invalid = await app.request("/tools/get_roadmap", {
    method: "POST",
    body: "not-json",
  });
  expect(invalid.status).toBe(400);
  expect((await invalid.json()).error.code).toBe("invalid_request");

  const noArgs = await app.request("/tools/get_roadmap", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ caller_id: "ST001", role: "teen" }),
  });
  expect(noArgs.status).toBe(400);
  expect((await noArgs.json()).error.code).toBe("invalid_request");

  const badRole = await app.request("/tools/get_roadmap", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      caller_id: "ST001",
      role: "admin",
      args: { student_id: "ST001" },
    }),
  });
  expect(badRole.status).toBe(400);
  expect((await badRole.json()).error.code).toBe("invalid_request");

  const unknown = await app.request("/tools/not_a_tool", {
    method: "POST",
    body: JSON.stringify({ caller_id: "ST001", role: "teen", args: {} }),
  });
  expect((await unknown.json()).error.code).toBe("not_found");
  const wrongMethod = await app.request("/tools/get_roadmap");
  expect(wrongMethod.status).toBe(404);
});
