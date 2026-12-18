import { Hono } from "hono";
import { playgroundRoutes } from "./routes/playground.routes";
import { toolRoutes } from "./routes/tool.routes";
import { ToolError } from "./utils/tool-error";

export const app = new Hono();

app.route("/", toolRoutes);
app.route("/", playgroundRoutes);
app.notFound((c) =>
  c.json(
    { ok: false, error: { code: "not_found", message: "Endpoint not found." } },
    404,
  ),
);
app.onError((error, c) => {
  const known = error instanceof ToolError;
  return c.json(
    {
      ok: false,
      error: {
        code: known ? error.code : "invalid_request",
        message: known ? error.message : "The request could not be completed.",
      },
    },
    known ? 400 : 500,
  );
});
