import "dotenv/config";
import bootstrap from "./app.controller.js";
bootstrap().catch(error => { console.error("Startup failed:", error.message); process.exit(1); });
