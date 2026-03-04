import mongoose from "mongoose";
import dns from "node:dns";

// function to connect to the mongodb database

export const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;
  const mongoDbName = process.env.MONGODB_DB_NAME || "chat-app";

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not set");
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  // Some networks block SRV lookups on default resolvers.
  // Force public DNS resolvers when using Atlas SRV URIs.
  if (mongoUri.startsWith("mongodb+srv://")) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }

  try {
    await mongoose.connect(mongoUri, {
      dbName: mongoDbName,
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`Database Connected (${mongoDbName})`);
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
  }
};
