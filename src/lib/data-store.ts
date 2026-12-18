import type { Dataset, Role } from "./types";

const root = `${import.meta.dir}/../..`;
const logPath = `${root}/actions_log.jsonl`;
const [students, parents, coaches, roadmaps, sessions, progress, faqs, meta] =
  await Promise.all(
    [
      "students",
      "parents",
      "coaches",
      "roadmaps",
      "sessions",
      "progress_logs",
      "faqs",
      "meta",
    ].map((name) => Bun.file(`${root}/data/${name}.json`).json()),
  );
const source: Dataset = {
  students,
  parents,
  coaches,
  roadmaps,
  sessions,
  progress,
  faqs,
};
export const now = Date.parse(meta.now);
const monthKey = (value: string | number) => {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: meta.timezone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(value));
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
};
const currentMonth = monthKey(now);

let data = structuredClone(source);
let actionLog = (await Bun.file(logPath).exists())
  ? await Bun.file(logPath).text()
  : "";
let actionWrite = Promise.resolve();
const counters = { task: 0, feedback: 0 };

function loadCounters() {
  counters.task = 0;
  counters.feedback = 0;
  for (const line of actionLog.split("\n")) {
    try {
      const { action_id } = JSON.parse(line) as { action_id?: string };
      if (action_id && /^T-\d+$/.test(action_id))
        counters.task = Math.max(counters.task, Number(action_id.slice(2)));
      if (action_id && /^FB-\d+$/.test(action_id))
        counters.feedback = Math.max(
          counters.feedback,
          Number(action_id.slice(3)),
        );
    } catch {
      /* Ignore an incomplete final log line. */
    }
  }
}
loadCounters();

export const getData = () => data;
export const nextActionId = (kind: "task" | "feedback") =>
  kind === "task"
    ? `T-${String(++counters.task).padStart(4, "0")}`
    : `FB-${String(++counters.feedback).padStart(4, "0")}`;
export const rollbackActionId = (kind: "task" | "feedback") => {
  counters[kind]--;
};

export function appendAction(
  tool: string,
  user: { id: string; role: Role },
  actionId: string,
  fields: Record<string, string>,
  monthlyRescheduleLimit?: number,
) {
  const line = `${JSON.stringify({ action_id: actionId, tool, caller_id: user.id, role: user.role, created_at: new Date(now).toISOString(), ...fields })}\n`;
  let allowed = monthlyRescheduleLimit === undefined;
  const operation = actionWrite
    .catch(() => {})
    .then(async () => {
      if (monthlyRescheduleLimit !== undefined) {
        const count = actionLog.split("\n").filter((entry) => {
          try {
            const action = JSON.parse(entry) as {
              tool?: string;
              student_id?: string;
              created_at?: string;
            };
            return (
              action.tool === "reschedule_session" &&
              action.student_id === fields.student_id &&
              action.created_at !== undefined &&
              monthKey(action.created_at) === currentMonth
            );
          } catch {
            return false;
          }
        }).length;
        if (count >= monthlyRescheduleLimit) return;
      }
      const nextLog = actionLog + line;
      await Bun.write(logPath, nextLog);
      actionLog = nextLog;
      allowed = true;
    });
  actionWrite = operation.then(
    () => {},
    () => {},
  );
  return operation.then(() => allowed);
}

export async function resetData() {
  await actionWrite.catch(() => {});
  actionLog = "";
  data = structuredClone(source);
  await Bun.write(logPath, "");
  loadCounters();
}
