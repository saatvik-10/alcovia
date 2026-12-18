import { fetchTools, invokeTool, resetData } from "./api/api";
import { mountRequestForm } from "./components/RequestForm";
import { mountResponsePanel } from "./components/ResponsePanel";
import { mountScenarioPicker } from "./components/ScenarioPicker";
import { node } from "./dom";
import { scenarios } from "./scenario/scenarios";
import type { Scenario } from "./types";

export function mountApp(root: HTMLElement) {
  const shell = node(
    "main",
    "mx-auto mt-[15px] mb-12 w-[min(100%-24px,600px)] min-[781px]:mt-7 min-[781px]:w-[min(1160px,calc(100%-36px))]",
  );

  const brandMark = node(
    "div",
    "grid size-12 place-items-center rounded-[15px] bg-brand font-display text-[19px] font-extrabold text-cream shadow-mark",
    "A",
  );
  brandMark.setAttribute("aria-hidden", "true");

  const brand = node(
    "div",
    "flex items-center gap-3",
    brandMark,
    node(
      "div",
      "",
      node(
        "p",
        "m-0 font-display text-[17px] font-extrabold leading-tight tracking-[0.02em] text-wine-dark",
        "ALCOVIA · INTERNAL SYSTEMS",
      ),
      node("p", "mt-1 mb-0 text-xs text-muted", "Tool layer review bench"),
    ),
  );

  const header = node(
    "header",
    "mb-6 flex items-center justify-between gap-4 max-[450px]:items-start",
    brand,
    node(
      "span",
      "rounded-full border border-[#e1cbb0] bg-[#fff7e9] px-[13px] py-2 text-xs font-bold text-wine shadow-lift max-[450px]:px-[9px] max-[450px]:py-[7px] max-[450px]:text-[10px]",
      "SYNTHETIC DATA · LOCAL",
    ),
  );
  const hero = node(
    "section",
    "mb-[23px] rounded-[22px] border border-[#fff9ee] bg-hero p-5 shadow-lift sm:p-6 min-[781px]:px-7",
    node(
      "p",
      "mt-0 mb-[7px] text-[11px] font-extrabold tracking-[0.14em] text-wine uppercase",
      "A hands-on safety demo",
    ),
    node(
      "h1",
      "m-0 font-display text-[clamp(27px,4vw,40px)] leading-[1.1] text-wine-dark",
      "Tool Bench",
    ),
    node(
      "p",
      "mt-[10px] mb-0 max-w-[720px] text-muted",
      "Try the same API an assistant would call. Load a scenario, inspect the request, and see what the policy allows or blocks.",
    ),
  );
  hero.setAttribute("aria-labelledby", "page-title");
  hero.querySelector("h1")!.id = "page-title";
  const requestRoot = node("div");
  requestRoot.id = "request-panel";
  const responseRoot = node("div");
  responseRoot.id = "response-panel";
  const workspace = node(
    "div",
    "grid items-start gap-5 min-[781px]:grid-cols-[minmax(290px,0.88fr)_minmax(0,1.12fr)]",
    requestRoot,
    responseRoot,
  );
  shell.append(header, hero, workspace);
  const toast = node(
    "div",
    "fixed right-5 bottom-5 max-w-[min(360px,calc(100vw-40px))] rounded-xl border border-[#f5dac1] bg-wine-dark px-[15px] py-3 text-cream shadow-toast",
  );
  toast.id = "toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.hidden = true;
  root.replaceChildren(shell, toast);
  const response = mountResponsePanel(responseRoot);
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
    requestRoot,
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
          result.ok ? "good" : "blocked",
        );
        response.setNote(
          result.error?.message ||
            (result.ok ? "Request completed." : "Request refused."),
        );
        expected = undefined;
      } catch (error) {
        expected = undefined;
        response.setState("Request failed", "blocked");
        response.showResponse(String(error));
      }
    },
    async () => {
      try {
        response.showResponse(await resetData());
        expected = undefined;
        response.setState("Data reset", "good");
        response.setNote("Source JSON restored and action log cleared.");
        showToast("Synthetic data and action log reset.");
      } catch (error) {
        showToast(String(error));
      }
    },
    () => {
      expected = undefined;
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
