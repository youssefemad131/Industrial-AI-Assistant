import mongoose from "mongoose";
const connectDB = async () => {
  const uri = process.env.MONGODB_URI || process.env.DB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log("MongoDB connected");
};
export default connectDB;
