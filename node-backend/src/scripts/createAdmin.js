import "dotenv/config";
import mongoose from "mongoose";
import userModel from "../DB/models/user.model.js";
import { generateHash } from "../utils/security/hashing.security.js";
const [name, code, email, password] = process.argv.slice(2);
if (!name || !code || !email || !password || password.length < 8) {
  console.error('Usage: npm run create-admin -- "Admin Name" ADMIN01 admin@example.com "StrongPassword123!"'); process.exit(1);
}
try {
  const uri = process.env.MONGODB_URI; if (!uri) throw new Error("MONGODB_URI is missing");
  await mongoose.connect(uri);
  const exists = await userModel.findOne({ $or: [{ code }, { email }] });
  if (exists) throw new Error("Code or email already exists");
  await userModel.create({ name, code, email, role: "admin", password: generateHash({ plaintext: password }), isActive: true, mustChangePassword: false });
  console.log(`Admin created: ${code}`);
} catch (error) { console.error(error.message); process.exitCode = 1; } finally { await mongoose.disconnect(); }
