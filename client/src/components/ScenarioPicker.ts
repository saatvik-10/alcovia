import type { Scenario } from "../types";

export function mountScenarioPicker(
  root: HTMLElement,
  scenarios: Scenario[],
  onSelect: (scenario: Scenario) => void,
) {
  for (const scenario of scenarios) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "scenario";
    button.textContent = scenario.label;
    button.addEventListener("click", () => onSelect(scenario));
    root.append(button);
  }
}
