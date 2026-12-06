import mongoose from "mongoose";
import Conversation from "../../DB/models/conversation.model.js";
import { answerQuestion } from "../../services/ai/claude.service.js";
const PERSONAS = ["Mariam", "Omar", "Salma"];
export async function sendMessage(req, res) {
  const { message, conversationId } = req.body || {};
  const persona = PERSONAS.includes(req.body?.persona) ? req.body.persona : "Omar";
  if (typeof message !== "string" || !message.trim()) return res.status(400).json({ message: "message is required" });
  if (message.length > 8000) return res.status(400).json({ message: "message is too long" });
  let conversation;
  if (conversationId) {
    if (!mongoose.isValidObjectId(conversationId)) return res.status(400).json({ message: "Invalid conversationId" });
    conversation = await Conversation.findOne({ _id: conversationId, user: req.user._id });
    if (!conversation) return res.status(404).json({ message: "Conversation not found" });
  } else {
    conversation = await Conversation.create({ user: req.user._id, title: message.trim().slice(0, 80), persona });
  }
  conversation.messages.push({ role: "user", content: message.trim() });
  const history = conversation.messages.slice(-20).map(m => ({ role: m.role, content: m.content }));
  try {
    const { data, mode, summary, understoodAs } = await answerQuestion({ history, sessionId: conversation._id.toString(), persona });
    const payload = { ...data, ai_summary: summary || null, understood_as: understoodAs || null, mode };
    conversation.messages.push({ role: "assistant", content: data.full_text || data.reply, data: payload });
    conversation.persona = persona;
    await conversation.save();
    return res.json({ conversationId: conversation._id, answer: data.reply, data: payload, mode });
  } catch (error) {
    await conversation.save();
    throw error;
  }
}
export async function listConversations(req, res) {
  const rows = await Conversation.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(50);
  return res.json({ conversations: rows.map(c => ({ id: c._id, title: c.title, updatedAt: c.updatedAt, lastMessage: c.messages.at(-1)?.content || "" })) });
}
export async function getConversation(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid conversation id" });
  const conversation = await Conversation.findOne({ _id: req.params.id, user: req.user._id });
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });
  return res.json({ conversation });
}
export async function deleteConversation(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid conversation id" });
  const result = await Conversation.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!result.deletedCount) return res.status(404).json({ message: "Conversation not found" });
  return res.json({ message: "Conversation deleted" });
}
