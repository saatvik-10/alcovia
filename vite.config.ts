import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  root: "client",
  plugins: [tailwindcss()],
  build: { outDir: "../dist", emptyOutDir: true },
  server: {
    proxy: {
      "/tools": "http://localhost:3000",
      "/reset": "http://localhost:3000",
    },
  },
});
