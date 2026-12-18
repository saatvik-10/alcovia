import type { Scenario, Tool } from "../types";
import { node } from "../dom";

type Request = {
  caller_id: string;
  role: string;
  args: Record<string, string>;
};

export function mountRequestForm(
  root: HTMLElement,
  onRun: (tool: string, request: Request) => void,
  onReset: () => void,
  onChange: () => void,
) {
  const inputClasses =
    "min-h-[43px] w-full rounded-[11px] border border-[#e7d1b6] bg-[#fff8ec] px-3 py-2.5 text-ink shadow-press";

  const role = node(
    "select",
    inputClasses,
    ...[
      ["teen", "Teen"],
      ["parent", "Parent"],
      ["coach", "Coach"],
    ].map(([value, label]) => {
      const option = node("option", "", label);
      option.value = value;
      return option;
    }),
  );
  role.id = "role";

  const caller = node("input", inputClasses);
  caller.id = "caller";
  caller.value = "ST003";
  caller.autocomplete = "off";
  caller.spellcheck = false;
  caller.setAttribute("aria-describedby", "caller-hint");

  const toolSelect = node("select", inputClasses);
  toolSelect.id = "tool";

  const description = node(
    "p",
    "mb-[13px] min-h-[43px] rounded-r-[9px] border-l-[3px] border-wine bg-[#f9ead5] px-3 py-2.5 text-xs text-[#624642]",
  );

  description.id = "description";
  description.setAttribute("aria-live", "polite");

  const args = node("div", "grid gap-[9px]");
  args.id = "args";

  const requestTitle = node(
    "h2",
    "m-0 font-display text-[21px] leading-tight text-wine-dark",
    "Build a request",
  );
  requestTitle.id = "request-title";

  const step = node(
    "span",
    "grid size-[27px] place-items-center rounded-[9px] bg-wine text-xs font-extrabold text-cream shadow-step",
    "01",
  );
  step.setAttribute("aria-hidden", "true");

  const roleField = node(
    "label",
    "mb-[13px] grid gap-1.5",
    node("span", "text-xs font-extrabold text-wine-dark", "Caller role"),
    role,
  );

  const callerField = node(
    "label",
    "mb-[13px] grid gap-1.5",
    node("span", "text-xs font-extrabold text-wine-dark", "Caller ID"),
    caller,
  );

  const callerHint = node(
    "p",
    "-mt-1 mb-[13px] text-[11px] text-muted",
    "Caller identity is simulated here. Try another ID to inspect access checks.",
  );
  callerHint.id = "caller-hint";

  const toolField = node(
    "label",
    "mb-[13px] grid gap-1.5",
    node("span", "text-xs font-extrabold text-wine-dark", "Tool"),
    toolSelect,
  );

  const runButton = node(
    "button",
    "min-h-[43px] cursor-pointer rounded-xl border border-[#f8d5ba] bg-primary px-[15px] py-2.5 text-[13px] font-extrabold text-cream shadow-button transition-transform duration-150 hover:-translate-y-px active:translate-y-px active:shadow-press motion-reduce:transition-none max-[450px]:w-full",
    "Run tool",
  );
  runButton.id = "run";
  runButton.type = "button";

  const resetButton = node(
    "button",
    "min-h-[43px] cursor-pointer rounded-xl border border-[#e5cfb2] bg-secondary px-[15px] py-2.5 text-[13px] font-extrabold text-wine shadow-button-secondary transition-transform duration-150 hover:-translate-y-px active:translate-y-px active:shadow-press motion-reduce:transition-none max-[450px]:w-full",
    "Reset data",
  );

  resetButton.id = "reset";
  resetButton.type = "button";

  const scenariosRoot = node("div", "flex flex-wrap gap-2");
  scenariosRoot.id = "scenarios";

  const section = node(
    "section",
    "min-w-0 rounded-[20px] border border-[#fff8ec] bg-panel p-4 shadow-lift sm:p-5",
    node(
      "div",
      "mb-[15px] flex items-center justify-between gap-2.5",
      requestTitle,
      step,
    ),
    roleField,
    callerField,
    callerHint,
    toolField,
    description,
    args,
    node(
      "div",
      "mt-4 flex gap-2.5 max-[450px]:flex-col",
      runButton,
      resetButton,
    ),
    node(
      "div",
      "mt-5 border-t border-[#dfc7aa] pt-[15px]",
      node(
        "h3",
        "mt-0 mb-[9px] font-display text-[15px] font-bold text-wine-dark",
        "Load a scenario",
      ),
      node(
        "p",
        "mt-0 mb-[10px] text-[11px] text-muted",
        "Scenarios prefill a request; press Run tool to send it.",
      ),
      scenariosRoot,
    ),
  );
  section.setAttribute("aria-labelledby", requestTitle.id);

  root.replaceChildren(section);

  let tools: Tool[] = [];

  function selectedTool() {
    return tools.find((tool) => tool.name === toolSelect.value);
  }

  function renderArgs(tool: Tool) {
    args.replaceChildren();
    description.textContent = tool.description;
    for (const [name, schema] of Object.entries(tool.parameters.properties)) {
      const label = node("span", "text-xs font-extrabold text-wine-dark");
      label.textContent = `${name} · ${tool.parameters.required?.includes(name) ? "required" : "optional"}`;
      const detail = node(
        "small",
        "font-medium text-muted",
        schema.description,
      );
      const input = schema.enum ? node("select") : node("input");
      if (input instanceof HTMLSelectElement) {
        const placeholder = node("option", "", "Choose a value");
        placeholder.value = "";
        input.add(placeholder);
        schema.enum?.forEach((item) => {
          const option = node("option", "", item);
          option.value = item;
          input.add(option);
        });
      } else {
        input.type = "text";
        input.placeholder = schema.description;
        input.autocomplete = "off";
      }
      input.className =
        "min-h-[43px] w-full rounded-[11px] border border-[#e7d1b6] bg-[#fff8ec] px-3 py-2.5 text-ink shadow-press placeholder:text-muted";
      input.dataset.arg = name;
      input.setAttribute("aria-label", name);
      label.append(" ", detail);
      const wrapper = node("label", "grid gap-[5px]", label, input);
      args.append(wrapper);
    }
  }

  function loadScenario(scenario: Scenario) {
    role.value = scenario.role;
    caller.value = scenario.caller;
    toolSelect.value = scenario.tool;
    const tool = selectedTool();
    if (!tool) return;
    renderArgs(tool);
    for (const [name, value] of Object.entries(scenario.args)) {
      const field = args.querySelector<HTMLInputElement | HTMLSelectElement>(
        `[data-arg="${CSS.escape(name)}"]`,
      );
      if (field) field.value = value;
    }
  }

  function submit() {
    const values = [
      ...args.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        "[data-arg]",
      ),
    ]
      .map((field) => [field.dataset.arg || "", field.value.trim()] as const)
      .filter(([, value]) => value !== "");
    onRun(toolSelect.value, {
      caller_id: caller.value.trim(),
      role: role.value,
      args: Object.fromEntries(values),
    });
  }

  toolSelect.addEventListener("change", () => {
    const tool = selectedTool();
    if (tool) renderArgs(tool);
    onChange();
  });
  role.addEventListener("change", () => {
    caller.value =
      role.value === "teen"
        ? "ST001"
        : role.value === "parent"
          ? "P001"
          : "C01";
    onChange();
  });
  caller.addEventListener("input", onChange);
  args.addEventListener("input", onChange);
  args.addEventListener("change", onChange);

  runButton.addEventListener("click", submit);
  resetButton.addEventListener("click", onReset);

  return {
    scenariosRoot,
    setTools(next: Tool[]) {
      tools = next;
      for (const item of tools)
        toolSelect.add(new Option(item.name, item.name));
      const first = selectedTool();
      if (first) renderArgs(first);
    },
    loadScenario,
  };
}
