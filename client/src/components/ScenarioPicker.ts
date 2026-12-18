import type { Scenario } from "../types";

export function mountScenarioPicker(
  root: HTMLElement,
  scenarios: Scenario[],
  onSelect: (scenario: Scenario) => void,
) {
  for (const scenario of scenarios) {
    const button = document.createElement("button");
    button.type = "button";
    button.className =
      "cursor-pointer rounded-full border border-[#e4cdb0] bg-chip px-[11px] py-2 text-[11px] font-bold text-[#58262a] shadow-chip transition-transform duration-150 hover:-translate-y-px hover:text-wine motion-reduce:transition-none";
    button.textContent = scenario.label;
    button.addEventListener("click", () => onSelect(scenario));
    root.append(button);
  }
}
