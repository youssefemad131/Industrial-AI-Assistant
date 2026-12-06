import { HttpError } from "../utils/httpError.js";
export async function analyzeWithPython({ question, sessionId, persona }) {
  const baseUrl = process.env.PYTHON_SERVICE_URL;
  const apiKey = process.env.PYTHON_SERVICE_API_KEY;
  if (!baseUrl || !apiKey) throw new HttpError(503, "Python analysis service is not configured");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number(process.env.PYTHON_SERVICE_TIMEOUT_MS || 20000));
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/internal/chat`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-Internal-API-Key": apiKey },
      body: JSON.stringify({ question, session_id: sessionId, persona }), signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new HttpError(response.status === 401 ? 502 : 503, data.detail || "Python analysis service failed");
    if (!data || typeof data.reply !== "string") throw new HttpError(502, "Python service returned an invalid response");
    return data;
  } catch (error) {
    if (error.name === "AbortError") throw new HttpError(504, "Python analysis service timed out");
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, "Cannot connect to Python analysis service");
  } finally { clearTimeout(timeout); }
}
export async function pythonHealth() {
  const baseUrl = process.env.PYTHON_SERVICE_URL;
  if (!baseUrl) return false;
  try { const r = await fetch(`${baseUrl.replace(/\/$/, "")}/health`, { signal: AbortSignal.timeout(3000) }); return r.ok; } catch { return false; }
}
