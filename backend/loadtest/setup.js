// Fake settings must be set before the app is loaded
process.env.NODE_ENV = "test";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.JWT_SECRET = "load-test-secret";
process.env.GEMINI_API_KEY = "fake-key";
process.env.MONGOMS_DOWNLOAD_DIR = "C:\\mongodb-binaries";
process.env.MONGOMS_VERSION = "6.0.14";

import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { MongoMemoryServer } from "mongodb-memory-server";

export const startTestServer = async () => {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  // Load the app only after the env vars above are set
  const { default: app } = await import("../app.js");
  const { default: User } = await import("../models/user.js");
  const { default: InterviewSession } = await import("../models/interviewSession.js");

  const email = "load@example.com";
  const password = "password123";

  const user = await User.create({
    firstName: "Load",
    lastName: "Tester",
    email,
    password: await bcrypt.hash(password, 10),
  });

  const session = await InterviewSession.create({
    userId: user._id,
    role: "Backend Developer",
    experience: "junior",
    difficulty: "easy",
    interviewType: "Technical",
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Log in once to get a token cookie
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const cookie = loginRes.headers.getSetCookie()[0].split(";")[0];

  const stop = async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongo.stop();
  };

  return { baseUrl, email, password, cookie, sessionId: session._id.toString(), stop };
};