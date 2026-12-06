import userModel from "../DB/models/user.model.js";
import { verifyToken } from "../utils/security/token.security.js";
export const auth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token, extra] = header.split(" ");
    if (scheme !== "Bearer" || !token || extra) return res.status(401).json({ message: "Bearer access token is required" });
    const decoded = verifyToken({ token });
    if (decoded.type !== "access") return res.status(401).json({ message: "Access token required" });
    const user = await userModel.findById(decoded._id).select("+password");
    if (!user || !user.isActive || user.tokenVersion !== decoded.tokenVersion) return res.status(401).json({ message: "Session is invalid or expired" });
    req.user = user;
    next();
  } catch { return res.status(401).json({ message: "Invalid or expired token" }); }
};
export const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: "Authentication required" });
  if (!allowedRoles.includes(req.user.role)) return res.status(403).json({ message: "You do not have permission" });
  next();
};
