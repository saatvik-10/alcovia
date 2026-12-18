import { expect, test } from "bun:test";
import {
  call,
  errorCode,
  setupTestState,
  resetData,
} from "../src/utils/helpers";
import { app } from "../server";

setupTestState();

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
  expect(
    (await call("reschedule_session", request("2026-12-21T22:00:01+05:30"))).ok,
  ).toBe(true);
  expect(
    (await call("reschedule_session", request("2026-12-23T17:30:00+05:30"))).ok,
  ).toBe(true);

  await resetData();
  expect(
    (await call("reschedule_session", request("2026-12-21T21:59:59+05:30"))).ok,
  ).toBe(true);
  expect(
    await errorCode(() =>
      call("reschedule_session", request("2026-12-23T17:30:00+05:30")),
    ),
  ).toBe("invalid_request");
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
  expect(
    after.data.sessions.find((session: any) => session.session_id === "S005")
      .start,
  ).toBe("2026-12-29T16:30:00+05:30");
  expect(await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text()).toBe(
    "",
  );
});
