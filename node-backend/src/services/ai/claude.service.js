import Anthropic from "@anthropic-ai/sdk";
import { UNDERSTAND_PROMPT, SUMMARY_PROMPT, PERSONA_STYLE } from "./systemPrompt.js";
import { toolDefinitions } from "./toolDefinitions.js";
import { executeTool } from "./toolExecutor.js";
import { analyzeWithPython } from "../python.service.js";

let client;
export const llmEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_MODEL && process.env.LLM_MODE !== "off");
const getClient = () => (client ||= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));
export const _setClientForTests = (c) => { client = c; };

const SUGGESTED = ["Did defects go up this week?", "Compare the shifts", "What data do you use?"];
const numbersIn = (text) => (String(text).match(/\d+(?:[.,]\d+)*/g) || []).map((n) => n.replace(/,/g, ""));

// Every number in the Claude summary must already appear in the engine's answer. Otherwise the summary is dropped.
export function summaryIsFaithful(summary, fullText) {
  if (!summary || summary.length > 500) return false;
  const allowed = new Set(numbersIn(fullText));
  if (!numbersIn(summary).every((n) => allowed.has(n))) return false;
  return !/\b(root cause (is|was)|definitely caused|confirmed (that )?the cause|is proven)\b/i.test(summary);
}

const textOf = (response) => response.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
const recent = (history) => history.slice(-7, -1).map((m) => ({ role: m.role, content: String(m.content).slice(0, 1500) }));

function chatReply(text, lang) {
  return { type: "message", intent: "llm_smalltalk", lang, reply: text, full_text: text, observed: "Not applicable: this reply is not a data answer, so nothing was calculated.",
    hypothesis: "None.", missing_data: "Not assessed.", evidence_strength: "Not assessed", source: "-", time_range: "-", next_check: "Choose one of the quick replies.", quick_replies: SUGGESTED };
}

async function summarise(data, userQuestion, persona) {
  const res = await getClient().messages.create({
    model: process.env.ANTHROPIC_MODEL, max_tokens: 200,
    system: SUMMARY_PROMPT.replace("PERSONA_STYLE", PERSONA_STYLE[persona] || PERSONA_STYLE.Omar),
    messages: [{ role: "user", content: `User question: ${userQuestion}\n\nComputed answer:\n${data.full_text}` }]
  });
  const text = textOf(res);
  return summaryIsFaithful(text, data.full_text) ? text : null;
}

/** Returns { data, mode, summary?, understoodAs? }.
 *  1) the Python engine answers first (it owns the numbers and the safety rules);
 *  2) if it did not understand, Claude maps the message to a supported question (tool call) or answers small talk;
 *  3) for data answers Claude may add a short plain-language summary that is checked against the engine text. */
export async function answerQuestion({ history, sessionId, persona }) {
  const userQuestion = history.at(-1).content;
  let data = await analyzeWithPython({ question: userQuestion, sessionId, persona });
  if (!llmEnabled()) return { data, mode: "rules-only" };

  let understoodAs;
  let mode = "claude";
  if (data.type === "fallback") {
    let response;
    try {
      response = await getClient().messages.create({ model: process.env.ANTHROPIC_MODEL, max_tokens: Number(process.env.ANTHROPIC_MAX_TOKENS || 600),
        system: UNDERSTAND_PROMPT, tools: toolDefinitions, tool_choice: { type: "auto" }, messages: [...recent(history), { role: "user", content: userQuestion }] });
    } catch (error) {
      console.error("Claude request failed:", error.message);
      return { data, mode: "rules-only", llmError: true };
    }
    const call = response.content.find((b) => b.type === "tool_use");
    if (call) {
      try {
        const rewritten = await executeTool(call.name, call.input, { sessionId, persona });
        if (rewritten.type !== "fallback") { data = rewritten; understoodAs = String(call.input?.question || "").slice(0, 500); }
      } catch (error) { console.error("Tool failed:", error.message); }
    } else {
      const text = textOf(response);
      if (text) return { data: chatReply(text, data.lang), mode };
    }
  }

  let summary = null;
  if (data.type === "answer" && process.env.LLM_SUMMARY !== "off") {
    try { summary = await summarise(data, userQuestion, persona); } catch (error) { console.error("Summary failed:", error.message); }
  }
  return { data, mode, summary, understoodAs };
}
