import { config } from "dotenv";
import { resolve } from "node:path";

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), ".env.local") });

import { runDatabaseSeed } from "../src/lib/services/seed";

async function seedDatabase() {
  console.log("--------------------------------------------------");
  console.log("🌱 SentimentIQ Safe Database Seed");
  console.log("--------------------------------------------------");

  try {
    const result = await runDatabaseSeed();
    console.log(`Connected to MongoDB Atlas database: "${result.dbName}"`);
    console.log(
      result.settingsCreated
        ? "Created default workspace settings."
        : "Workspace settings already exist (preserved user configuration).",
    );
    console.log("Feedback seeding complete:");
    console.log(`  - Newly inserted seed records: ${result.insertedCount}`);
    console.log(`  - Existing seed records preserved: ${result.existingCount}`);
    console.log(
      result.reportCreated
        ? "Created initial sample Business Insight Report."
        : "Saved reports already exist (preserved existing reports).",
    );
    console.log("--------------------------------------------------");
    console.log("✅ Database Seed Completed Successfully!");
    console.log("--------------------------------------------------");
    process.exit(0);
  } catch (error) {
    console.error("❌ Seed Script Error:", error);
    process.exit(1);
  }
}

seedDatabase();
