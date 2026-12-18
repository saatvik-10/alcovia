import { expect, test } from "bun:test";
import { call, errorCode, setupTestState, resetData } from "./helpers";
import { app, tools } from "../server";

setupTestState();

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
  expect(unknown.status).toBe(404);
  expect((await unknown.json()).error.code).toBe("not_found");

  const forbidden = await app.request("/tools/get_roadmap", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      caller_id: "P001",
      role: "parent",
      args: { student_id: "ST002" },
    }),
  });
  expect(forbidden.status).toBe(403);
  expect((await forbidden.json()).error.code).toBe("forbidden");

  const conflict = await app.request("/tools/reschedule_session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      caller_id: "P014",
      role: "parent",
      args: {
        session_id: "S005",
        new_datetime: "2026-12-26T18:15:00+05:30",
      },
    }),
  });
  expect(conflict.status).toBe(409);
  expect((await conflict.json()).error.code).toBe("needs_clarification");
  const wrongMethod = await app.request("/tools/get_roadmap");
  expect(wrongMethod.status).toBe(404);
});
