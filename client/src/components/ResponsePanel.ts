export function mountResponsePanel(root: HTMLElement) {
  root.innerHTML = `<section class="panel output-panel" aria-labelledby="response-title">
    <div class="output-head"><div class="panel-head" style="margin:0"><h2 id="response-title">Response</h2><span class="step" aria-hidden="true">02</span></div><span id="state" class="state" role="status" aria-live="polite">Waiting</span></div>
    <div class="well"><div class="well-label"><span>Request</span><span>POST /tools/…</span></div><pre id="request-output" class="empty">Choose a tool or load a scenario.</pre></div>
    <div class="well"><div class="well-label"><span>Tool response</span><span>JSON</span></div><pre id="response-output" class="empty">The response will appear here.</pre></div>
    <p id="result-note" class="note">Requests use the local synthetic dataset. Actions change local state until reset.</p>
  </section>`;
  const state = root.querySelector<HTMLElement>("#state")!;
  const request = root.querySelector<HTMLElement>("#request-output")!;
  const response = root.querySelector<HTMLElement>("#response-output")!;
  const note = root.querySelector<HTMLElement>("#result-note")!;
  return {
    setState(text: string, className = "state") {
      state.textContent = text;
      state.className = className;
    },
    showRequest(value: unknown, noteText: string) {
      request.textContent = JSON.stringify(value, null, 2);
      request.className = "";
      note.textContent = noteText;
    },
    showResponse(value: unknown, empty = false) {
      response.textContent =
        typeof value === "string" ? value : JSON.stringify(value, null, 2);
      response.className = empty ? "empty" : "";
    },
    setNote(text: string) {
      note.textContent = text;
    },
  };
}
