import { Hono } from "hono";
import {
  redirectPlayground,
  serveAsset,
  servePlayground,
} from "../controllers/playground.controller";

export const playgroundRoutes = new Hono();

playgroundRoutes.get("/", servePlayground);
playgroundRoutes.get("/assets/:file", serveAsset);
playgroundRoutes.get("/playground.html", redirectPlayground);
