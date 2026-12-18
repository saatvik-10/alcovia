import { expect, spyOn, test } from "bun:test";
import { call, errorCode, setupTestState, resetData } from "./helpers";

setupTestState();

test("unauthorized action calls do not append action records", async () => {
  expect(
    await errorCode(() =>
      call("escalate_to_coach", {
        caller_id: "P001",
        role: "parent",
        args: {
          student_id: "ST002",
          reason: "help",
          summary: "Please review.",
        },
      }),
    ),
  ).toBe("forbidden");
  expect(
    await errorCode(() =>
      call("log_feedback", {
        caller_id: "P001",
        role: "parent",
        args: { student_id: "ST002", text: "Please review." },
      }),
    ),
  ).toBe("forbidden");
  expect(await Bun.file(`${import.meta.dir}/../actions_log.jsonl`).text()).toBe(
    "",
  );
});

test("an action log write failure does not poison later action writes", async () => {
  const write = spyOn(Bun, "write").mockRejectedValueOnce(
    new Error("disk unavailable"),
  );
  try {
    await expect(
      call("log_feedback", {
        caller_id: "ST009",
        role: "teen",
        args: { student_id: "ST009", text: "The first write fails." },
      }),
    ).rejects.toThrow("disk unavailable");
  } finally {
    write.mockRestore();
  }
  const next = await call("log_feedback", {
    caller_id: "ST009",
    role: "teen",
    args: { student_id: "ST009", text: "The next write succeeds." },
  });
  expect(next.data.feedback.feedback_id).toBe("FB-0001");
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
