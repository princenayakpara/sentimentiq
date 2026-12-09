import mongoose, { type Mongoose } from "mongoose";

function getMongoUri(): string | undefined {
  return process.env.MONGODB_URI?.trim();
}

export class DatabaseNotConfiguredError extends Error {
  code = "DATABASE_NOT_CONFIGURED";

  constructor() {
    super(
      "MongoDB is not configured. Add MONGODB_URI to .env.local and restart the server.",
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

const globalForMongoose = globalThis as typeof globalThis & {
  __sentimentiqMongoose?: MongooseCache;
};

const cached: MongooseCache =
  globalForMongoose.__sentimentiqMongoose ?? {
    conn: null,
    promise: null,
  };

if (!globalForMongoose.__sentimentiqMongoose) {
  globalForMongoose.__sentimentiqMongoose = cached;
}

export function isDatabaseConfigured(): boolean {
  const uri = getMongoUri();
  return Boolean(uri && uri.length > 0);
}

/**
 * Sanitizes any MongoDB URI or credentials from error strings to prevent leaking secrets.
 */
export function sanitizeDatabaseError(error: unknown): string {
  if (error instanceof Error) {
    if (/auth|unauthorized|not authorized/i.test(error.name)) {
      return "MongoDB rejected authentication or authorization.";
    }
    if (/selection|network|timeout|topology|notconnected/i.test(error.name)) {
      return "MongoDB is unreachable or temporarily unavailable.";
    }
    return "MongoDB could not complete the requested operation.";
  }
  return "Unable to connect to MongoDB.";
}

export async function connectToDatabase(): Promise<Mongoose> {
  const uri = getMongoUri();
  if (!uri) {
    throw new DatabaseNotConfiguredError();
  }

  if (cached.conn && cached.conn.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    mongoose.set("strictQuery", true);
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 45000,
        family: 4,
      })
      .catch((error: unknown) => {
        cached.promise = null;
        const safeMessage = sanitizeDatabaseError(error);
        const wrappedError = new Error(safeMessage);
        wrappedError.name = error instanceof Error ? error.name : "MongoConnectionError";
        console.error(
          "MongoDB Connection Failed:",
          wrappedError.name,
        );
        throw wrappedError;
      });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
}

export async function checkDatabaseConnection(): Promise<{
  status: "connected" | "not_configured" | "error";
  message?: string;
}> {
  if (!isDatabaseConfigured()) {
    return { status: "not_configured" };
  }

  try {
    const connection = await connectToDatabase();
    await connection.connection.db?.admin().ping();
    return { status: "connected" };
  } catch (error) {
    return {
      status: "error",
      message: sanitizeDatabaseError(error),
    };
  }
}
