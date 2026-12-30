import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";
import "./console-refresh.css";
import "./workspace-details.css";
import "./operations-workbench.css";

createRoot(document.getElementById("root")!).render(<App />);
