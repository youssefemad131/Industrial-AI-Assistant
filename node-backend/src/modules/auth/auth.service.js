import { compareHash, generateHash } from "../../utils/security/hashing.security.js";
import { generateToken, verifyToken } from "../../utils/security/token.security.js";
import userModel from "../../DB/models/user.model.js"
const safeUser = (u) => ({ id: u._id, name: u.name, code: u.code, email: u.email, role: u.role, isActive: u.isActive, mustChangePassword: u.mustChangePassword });
const tokensFor = (user) => ({
  access_token: generateToken({ payload: { _id: user._id.toString(), type: "access", tokenVersion: user.tokenVersion } }),
  refresh_token: generateToken({ payload: { _id: user._id.toString(), type: "refresh", tokenVersion: user.tokenVersion }, signature: process.env.REFRESH_TOKEN_SIGNATURE, options: { expiresIn: Number(process.env.REFRESH_TOKEN_EXPIRES_IN || 604800) } })
});
export const login = async (req, res) => {
  const { code, password } = req.body || {};
  if (!code || !password) return res.status(400).json({ message: "Code and password are required" });
  const user = await userModel.findOne({ code: String(code).trim() }).select("+password");
  if (!user || !compareHash({ plaintext: String(password), hashPassword: user.password })) return res.status(401).json({ message: "Invalid code or password" });
  if (!user.isActive) return res.status(403).json({ message: "Account is deactivated" });
  return res.json({ message: "Login successful", user: safeUser(user), ...tokensFor(user) });
};
export const refresh = async (req, res) => {
  const { refresh_token } = req.body || {};
  if (!refresh_token) return res.status(400).json({ message: "refresh_token is required" });
  let payload;
  try { payload = verifyToken({ token: refresh_token, signature: process.env.REFRESH_TOKEN_SIGNATURE }); }
  catch { return res.status(401).json({ message: "Invalid or expired refresh token" }); }
  if (payload.type !== "refresh") return res.status(401).json({ message: "Refresh token required" });
  const user = await userModel.findById(payload._id);
  if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) return res.status(401).json({ message: "Session is no longer valid" });
  return res.json(tokensFor(user));
};
export const logout = async (req, res) => {
  req.user.tokenVersion += 1; await req.user.save();
  return res.json({ message: "Logged out successfully" });
};
export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) return res.status(400).json({ message: "currentPassword and newPassword are required" });
  if (String(newPassword).length < 8) return res.status(400).json({ message: "New password must be at least 8 characters" });
  if (!compareHash({ plaintext: String(currentPassword), hashPassword: req.user.password })) return res.status(401).json({ message: "Current password is incorrect" });
  req.user.password = generateHash({ plaintext: String(newPassword) });
  req.user.mustChangePassword = false; req.user.tokenVersion += 1;
  await req.user.save();
  return res.json({ message: "Password changed. Please log in again." });
};
export const me = async (req, res) => res.json({ user: safeUser(req.user) });
