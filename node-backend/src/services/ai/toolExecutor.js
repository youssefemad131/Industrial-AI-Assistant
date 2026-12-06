import { analyzeWithPython } from "../python.service.js";
export async function executeTool(name, input, ctx) {
  if (name !== "ask_factorylens") throw new Error(`Tool is not allowed: ${name}`);
  const question = String(input?.question || "").trim().slice(0, 500);
  if (!question) throw new Error("Tool input has no question");
  return analyzeWithPython({ question, sessionId: ctx.sessionId, persona: ctx.persona });
}
