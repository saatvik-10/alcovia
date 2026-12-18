import { Hono } from "hono";
import { invokeTool, listTools, reset } from "../controllers/tool.controller";

export const toolRoutes = new Hono();

toolRoutes.get("/tools", listTools);
toolRoutes.post("/reset", reset);
toolRoutes.post("/tools/:toolName", invokeTool);
