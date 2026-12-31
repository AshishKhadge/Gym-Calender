import dns from "dns";
import mongoose from "mongoose";

let cachedPromise = null;
let indexesEnsured = false;

const ensureWorkoutIndexes = async (connection) => {
  if (indexesEnsured) return;
  try {
    const collection = connection.db.collection("workouts");
    const indexes = await collection.indexes().catch(() => []);
    const legacyDateIndex = indexes.find((idx) => idx.name === "date_1" && idx.unique);
    if (legacyDateIndex) {
      await collection.dropIndex("date_1");
      console.log("Dropped legacy unique date_1 index on workouts collection.");
    }
    await collection.createIndex({ userId: 1, date: 1 }, { unique: true });
    indexesEnsured = true;
  } catch (err) {
    console.warn("Index check warning:", err.message);
  }
};

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    await ensureWorkoutIndexes(mongoose.connection);
    return mongoose.connection;
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI environment variable is not defined.");
  }

  // On Windows local Node environments, c-ares SRV lookup can occasionally fail against localhost DNS
  if (!process.env.VERCEL && mongoUri.startsWith("mongodb+srv://")) {
    try {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    } catch {
      // Ignore if environment forbids changing DNS servers
    }
  }

  if (!cachedPromise) {
    cachedPromise = mongoose
      .connect(mongoUri, {
        serverSelectionTimeoutMS: 10000,
      })
      .then(async (conn) => {
        console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
        await ensureWorkoutIndexes(conn.connection);
        return conn.connection;
      })
      .catch((error) => {
        cachedPromise = null;
        throw error;
      });
  }

  return cachedPromise;
};
