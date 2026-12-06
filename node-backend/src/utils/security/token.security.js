import jwt from "jsonwebtoken";
export const generateToken = ({ payload = {}, signature = process.env.ACCESS_TOKEN_SIGNATURE, options = { expiresIn: Number(process.env.ACCESS_TOKEN_EXPIRES_IN || 1800) } } = {}) => {
  if (!signature) throw new Error("Token signing secret is not configured");
  return jwt.sign(payload, signature, options);
};
export const verifyToken = ({ token = "", signature = process.env.ACCESS_TOKEN_SIGNATURE } = {}) => {
  if (!signature) throw new Error("Token verification secret is not configured");
  return jwt.verify(token, signature);
};
