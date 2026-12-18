import { fetchTools, invokeTool, resetData } from "./api/api";
import { mountRequestForm } from "./components/RequestForm";
import { mountResponsePanel } from "./components/ResponsePanel";
import { mountScenarioPicker } from "./components/ScenarioPicker";
import { scenarios } from "./scenario/scenarios";
import type { Scenario } from "./types";

export function mountApp(root: HTMLElement) {
  root.innerHTML = `<main class="shell">
    <header class="topbar"><div class="brand"><div class="brand-mark" aria-hidden="true">A</div><div><p class="brand-name">ALCOVIA · INTERNAL SYSTEMS</p><p class="brand-sub">Tool layer review bench</p></div></div><span class="local-tag">SYNTHETIC DATA · LOCAL</span></header>
    <section class="hero" aria-labelledby="page-title"><p class="eyebrow">A hands-on safety demo</p><h1 id="page-title">Tool Bench</h1><p>Try the same API an assistant would call. Load a scenario, inspect the request, and see what the policy allows or blocks.</p></section>
    <div class="workspace"><div id="request-panel"></div><div id="response-panel"></div></div>
  </main><div id="toast" class="toast" role="status" aria-live="polite" hidden></div>`;
  const response = mountResponsePanel(
    root.querySelector<HTMLElement>("#response-panel")!,
  );
  let expected: Scenario | undefined;
  let toastTimer = 0;
  function showToast(message: string) {
    const toast = root.querySelector<HTMLElement>("#toast")!;
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 2600);
  }
  const form = mountRequestForm(
    root.querySelector<HTMLElement>("#request-panel")!,
    async (tool, request) => {
      response.showRequest(request, `POST /tools/${tool}`);
      response.setState("Running…");
      try {
        const { result } = await invokeTool(tool, request);
        response.showResponse(result);
        const matched =
          expected &&
          result.ok === expected.ok &&
          (!expected.errorCode || result.error?.code === expected.errorCode) &&
          (!expected.absent ||
            !JSON.stringify(result).includes(expected.absent));
        response.setState(
          expected
            ? matched
              ? "Scenario passed"
              : "Check result"
            : result.ok
              ? "Allowed"
              : "Blocked",
          `state ${result.ok ? "good" : "blocked"}`,
        );
        response.setNote(
          result.error?.message ||
            (result.ok ? "Request completed." : "Request refused."),
        );
        expected = undefined;
      } catch (error) {
        response.setState("Request failed", "state blocked");
        response.showResponse(String(error));
      }
    },
    async () => {
      try {
        response.showResponse(await resetData());
        expected = undefined;
        response.setState("Data reset", "state good");
        response.setNote("Source JSON restored and action log cleared.");
        showToast("Synthetic data and action log reset.");
      } catch (error) {
        showToast(String(error));
      }
    },
  );
  mountScenarioPicker(form.scenariosRoot, scenarios, (scenario) => {
    expected = scenario;
    form.loadScenario(scenario);
    response.setState(`Expect ${scenario.ok ? "allow" : "block"}`);
    response.setNote(`Scenario: ${scenario.label}`);
    response.showResponse(
      "Ready. Run the request to see the policy result.",
      true,
    );
  });
  void fetchTools()
    .then(form.setTools)
    .catch((error) => showToast(String(error)));
}
