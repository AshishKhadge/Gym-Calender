import dns from "dns";
import mongoose from "mongoose";

let cachedPromise = null;
let indexesEnsured = false;

const ensureIndexes = async (connection) => {
  if (indexesEnsured) return;
  try {
    const workoutsCol = connection.db.collection("workouts");
    const workoutIndexes = await workoutsCol.indexes().catch(() => []);
    const legacyDateIndex = workoutIndexes.find(
      (idx) => idx.name === "date_1" && idx.unique
    );
    if (legacyDateIndex) {
      await workoutsCol.dropIndex("date_1");
      console.log("Dropped legacy unique date_1 index on workouts collection.");
    }
    await workoutsCol.createIndex({ userId: 1, date: 1 }, { unique: true });

    const usersCol = connection.db.collection("users");
    const userIndexes = await usersCol.indexes().catch(() => []);
    const legacyEmailIndex = userIndexes.find(
      (idx) => idx.name === "email_1" && idx.unique
    );
    if (legacyEmailIndex) {
      await usersCol.dropIndex("email_1");
      console.log("Dropped legacy unique email_1 index on users collection.");
    }

    indexesEnsured = true;
  } catch (err) {
    console.warn("Index check warning:", err.message);
  }
};

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    await ensureIndexes(mongoose.connection);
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
        console.log(
          `MongoDB connected: ${conn.connection.host}/${conn.connection.name}`
        );
        await ensureIndexes(conn.connection);
        return conn.connection;
      })
      .catch((error) => {
        cachedPromise = null;
        throw error;
      });
  }

  return cachedPromise;
};
