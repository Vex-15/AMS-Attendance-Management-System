import "dotenv/config";
import { config } from "./config.js";
import { connectMongo, disconnectMongo } from "./mongo.js";
import { seedDatabase } from "./seed.js";
const fresh = process.argv.includes("--fresh");
async function main() {
  console.log(`[seed] Using MongoDB at ${config.mongoUri}`);
  await connectMongo(10, 1e3);
  await seedDatabase({ fresh });
  const counts = await Promise.all([
    (await import("./models.js")).UserModel.estimatedDocumentCount(),
    (await import("./models.js")).StudentModel.estimatedDocumentCount(),
    (await import("./models.js")).AttendanceModel.estimatedDocumentCount()
  ]);
  console.log(`[seed] Verified collections: ${counts[0]} users, ${counts[1]} students, ${counts[2]} attendance rows`);
}
main().catch((error) => {
  console.error("[seed] Failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(async () => {
  await disconnectMongo().catch(() => void 0);
});
