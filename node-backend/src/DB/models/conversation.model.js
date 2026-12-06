import mongoose from "mongoose";
const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true, maxlength: 20000 },
  data: { type: mongoose.Schema.Types.Mixed, default: null }, // structured engine answer (blocks, quick replies...) for assistant messages
  createdAt: { type: Date, default: Date.now }
}, { _id: true });
const conversationSchema = new mongoose.Schema({ user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }, title: { type: String, default: "New conversation", maxlength: 120 }, persona: { type: String, default: "Omar" }, messages: { type: [messageSchema], default: [] } }, { timestamps: true });
export default mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);
