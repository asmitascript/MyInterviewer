import mongoose from "mongoose";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";

// 30 minutes: only the very first run downloads MongoDB
beforeAll(async () => {
  await connectTestDb();
}, 1800000);

afterEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
}, 60000);

test("can save and read a record in the temporary database", async () => {
  const Ping = mongoose.model("Ping", new mongoose.Schema({ name: String }));

  await Ping.create({ name: "hello" });
  const found = await Ping.findOne({ name: "hello" });

  expect(found).not.toBeNull();
  expect(found.name).toBe("hello");
}, 30000);