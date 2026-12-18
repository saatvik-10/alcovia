import "./style.css";
import { mountApp } from "./App";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("App root element not found.");
mountApp(root);
