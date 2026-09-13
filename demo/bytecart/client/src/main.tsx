import { BugReplay } from '@ctrlplus/bug-replay-sdk';

const bugReplay = new BugReplay({
  apiKey: import.meta.env.VITE_CTRL_Z_API_KEY || "demo-key",
  endpoint: import.meta.env.VITE_CTRL_Z_API_URL || "http://127.0.0.1:8000/api",
  appVersion: "1.0.0"
});
bugReplay.init();

import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
