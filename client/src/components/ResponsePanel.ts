import { node } from "../dom";

export function mountResponsePanel(root: HTMLElement) {
  const title = node(
    "h2",
    "m-0 font-display text-[21px] leading-tight text-wine-dark",
    "Response",
  );
  title.id = "response-title";

  const step = node(
    "span",
    "grid size-[27px] place-items-center rounded-[9px] bg-wine text-xs font-extrabold text-cream shadow-step",
    "02",
  );
  step.setAttribute("aria-hidden", "true");

  const state = node(
    "span",
    "rounded-full border border-[#ddc5a8] bg-[#f5e4cc] px-2.5 py-1.5 text-[11px] font-extrabold text-[#624b43]",
    "Waiting",
  );
  state.id = "state";
  state.setAttribute("role", "status");
  state.setAttribute("aria-live", "polite");

  const request = node(
    "pre",
    "font-display text-[13px] italic leading-relaxed whitespace-pre-wrap break-words text-[#624b43]",
    "Choose a tool or load a scenario.",
  );
  request.id = "request-output";

  const response = node(
    "pre",
    "font-display text-[13px] italic leading-relaxed whitespace-pre-wrap break-words text-[#624b43]",
    "The response will appear here.",
  );
  response.id = "response-output";

  const well = (kind: string, hint: string, output: HTMLElement) =>
    node(
      "div",
      "max-h-[330px] min-h-[125px] overflow-auto rounded-[13px] border border-[#d9c2a5] bg-[#f2e0c7] p-3.5 shadow-press",
      node(
        "div",
        "mb-2 flex justify-between text-[10px] font-extrabold tracking-[0.09em] text-[#624b43] uppercase",
        node("span", "", kind),
        node("span", "", hint),
      ),
      output,
    );

  const note = node(
    "p",
    "m-0 text-[11px] text-muted",
    "Requests use the local synthetic dataset. Actions change local state until reset.",
  );
  note.id = "result-note";

  const section = node(
    "section",
    "grid min-w-0 gap-[13px] rounded-[20px] border border-[#fff8ec] bg-panel p-4 shadow-lift sm:p-5",
    node(
      "div",
      "flex items-center justify-between gap-3",
      node("div", "flex items-center justify-between gap-2.5", title, step),
      state,
    ),
    well("Request", "POST /tools/…", request),
    well("Tool response", "JSON", response),
    note,
  );
  section.setAttribute("aria-labelledby", title.id);

  root.replaceChildren(section);

  return {
    setState(
      text: string,
      variant: "neutral" | "good" | "blocked" = "neutral",
    ) {
      state.textContent = text;
      state.className = `rounded-full border px-2.5 py-1.5 text-[11px] font-extrabold ${variant === "good" ? "border-[#b9d0b9] bg-[#e7f0df] text-green" : variant === "blocked" ? "border-[#e2baba] bg-[#f8e4d9] text-red" : "border-[#ddc5a8] bg-[#f5e4cc] text-[#624b43]"}`;
    },
    showRequest(value: unknown, noteText: string) {
      request.textContent = JSON.stringify(value, null, 2);
      request.className =
        "font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-ink";
      note.textContent = noteText;
    },
    showResponse(value: unknown, empty = false) {
      response.textContent =
        typeof value === "string" ? value : JSON.stringify(value, null, 2);
      response.className = empty
        ? "font-display text-[13px] italic leading-relaxed whitespace-pre-wrap break-words text-[#624b43]"
        : "font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-ink";
    },
    setNote(text: string) {
      note.textContent = text;
    },
  };
}
