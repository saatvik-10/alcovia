import type { Scenario, Tool } from "../types";

type Request = {
  caller_id: string;
  role: string;
  args: Record<string, string>;
};

export function mountRequestForm(
  root: HTMLElement,
  onRun: (tool: string, request: Request) => void,
  onReset: () => void,
) {
  root.innerHTML = `<section class="panel" aria-labelledby="request-title">
    <div class="panel-head"><h2 id="request-title">Build a request</h2><span class="step" aria-hidden="true">01</span></div>
    <label class="field"><span>Caller role</span><select id="role"><option value="teen">Teen</option><option value="parent">Parent</option><option value="coach">Coach</option></select></label>
    <label class="field"><span>Caller ID</span><input id="caller" value="ST003" autocomplete="off" spellcheck="false" aria-describedby="caller-hint"></label>
    <p class="hint" id="caller-hint">Caller identity is simulated here. Try another ID to inspect access checks.</p>
    <label class="field"><span>Tool</span><select id="tool"></select></label>
    <p id="description" class="tool-description" aria-live="polite"></p><div id="args" class="args"></div>
    <div class="actions"><button id="run" class="btn" type="button">Run tool</button><button id="reset" class="btn btn-secondary" type="button">Reset data</button></div>
    <div class="scenarios"><h3>Load a scenario</h3><p>Scenarios prefill a request; press Run tool to send it.</p><div id="scenarios" class="scenario-list"></div></div>
  </section>`;
  const role = root.querySelector<HTMLSelectElement>("#role")!;
  const caller = root.querySelector<HTMLInputElement>("#caller")!;
  const toolSelect = root.querySelector<HTMLSelectElement>("#tool")!;
  const description = root.querySelector<HTMLElement>("#description")!;
  const args = root.querySelector<HTMLElement>("#args")!;
  let tools: Tool[] = [];

  function selectedTool() {
    return tools.find((tool) => tool.name === toolSelect.value);
  }
  function renderArgs(tool: Tool) {
    args.replaceChildren();
    description.textContent = tool.description;
    for (const [name, schema] of Object.entries(tool.parameters.properties)) {
      const wrapper = document.createElement("label");
      wrapper.className = "arg-field";
      const label = document.createElement("span");
      label.className = "arg-label";
      label.textContent = `${name} · ${tool.parameters.required?.includes(name) ? "required" : "optional"}`;
      const detail = document.createElement("small");
      detail.textContent = schema.description;
      label.append(" ", detail);
      const input = schema.enum
        ? document.createElement("select")
        : document.createElement("input");
      if (input instanceof HTMLSelectElement) {
        input.add(new Option("Choose a value", ""));
        schema.enum?.forEach((item) => input.add(new Option(item, item)));
      } else {
        input.type = "text";
        input.placeholder = schema.description;
        input.autocomplete = "off";
      }
      input.dataset.arg = name;
      input.setAttribute("aria-label", name);
      wrapper.append(label, input);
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
  });
  role.addEventListener("change", () => {
    caller.value =
      role.value === "teen"
        ? "ST001"
        : role.value === "parent"
          ? "P001"
          : "C01";
  });
  root.querySelector("#run")!.addEventListener("click", submit);
  root.querySelector("#reset")!.addEventListener("click", onReset);
  return {
    scenariosRoot: root.querySelector<HTMLElement>("#scenarios")!,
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
