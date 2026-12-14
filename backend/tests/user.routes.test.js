import request from "supertest";
import app from "../app.js";
import User from "../models/user.js";
import InterviewSession from "../models/interviewSession.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";

beforeAll(async () => {
  await connectTestDb();
}, 60000);

beforeEach(() => {
  // The controller prints a lot of logs; keep the test output clean
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  jest.restoreAllMocks();
  await clearTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
}, 60000);

const createLoggedInUser = async (firstName, email) => {
  const agent = request.agent(app);
  await agent.post("/auth/register").send({
    firstName,
    lastName: "Tester",
    email,
    password: "password123",
  });
  await agent.post("/auth/login").send({ email, password: "password123" });
  const user = await User.findOne({ email });
  return { agent, userId: user._id };
};

const makeSession = (userId, overrides = {}) =>
  InterviewSession.create({
    userId,
    role: "Backend Developer",
    experience: "junior",
    difficulty: "easy",
    interviewType: "Technical",
    ...overrides,
  });

describe("GET /user/allinterviews", () => {
  test("rejects a request without login with 401", async () => {
    const res = await request(app).get("/user/allinterviews");
    expect(res.statusCode).toBe(401);
  });

  test("returns 404 when the user has no completed or paused interviews", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId); // Ongoing, so it should not count

    const res = await agent.get("/user/allinterviews");

    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("No completed interviews found");
  });

  test("returns only Completed and Pause interviews, not Ongoing ones", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, { status: "Completed" });
    await makeSession(userId, { status: "Pause" });
    await makeSession(userId, { status: "Ongoing" });

    const res = await agent.get("/user/allinterviews");

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.count).toBe(2);
    const statuses = res.body.interviews.map((i) => i.status).sort();
    expect(statuses).toEqual(["Completed", "Pause"]);
  });

  test("returns the newest interview first", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    const older = await makeSession(userId, {
      status: "Completed",
      createdAt: new Date("2026-01-01T10:00:00Z"),
    });
    const newer = await makeSession(userId, {
      status: "Completed",
      createdAt: new Date("2026-02-01T10:00:00Z"),
    });

    const res = await agent.get("/user/allinterviews");

    expect(res.body.interviews[0].sessionId).toBe(newer._id.toString());
    expect(res.body.interviews[1].sessionId).toBe(older._id.toString());
  });

  test("never includes another user's interviews", async () => {
    const alice = await createLoggedInUser("Alice", "alice@example.com");
    const bobby = await createLoggedInUser("Bobby", "bobby@example.com");
    await makeSession(alice.userId, { status: "Completed" });
    const bobbySession = await makeSession(bobby.userId, { status: "Completed" });

    const res = await alice.agent.get("/user/allinterviews");

    expect(res.body.count).toBe(1);
    const ids = res.body.interviews.map((i) => i.sessionId);
    expect(ids).not.toContain(bobbySession._id.toString());
  });

  test("returns the interview summary fields and the final score", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, {
      status: "Completed",
      finalFeedback: { overallScore: 8, summary: "Strong interview." },
    });

    const res = await agent.get("/user/allinterviews");
    const item = res.body.interviews[0];

    expect(item.role).toBe("Backend Developer");
    expect(item.experience).toBe("junior");
    expect(item.difficulty).toBe("easy");
    expect(item.interviewType).toBe("Technical");
    expect(item.overallFinalFeedback).toBe(8);
    expect(item.totalQuestions).toBe(1);
  });

  test("shows a score of 0 for a paused interview with no feedback yet", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, { status: "Pause" });

    const res = await agent.get("/user/allinterviews");

    expect(res.body.interviews[0].overallFinalFeedback).toBe(0);
  });

  test("returns 500 when the database query fails", async () => {
    const { agent } = await createLoggedInUser("Alice", "alice@example.com");
    jest.spyOn(InterviewSession, "find").mockImplementationOnce(() => {
      throw new Error("db down");
    });

    const res = await agent.get("/user/allinterviews");

    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe("Failed to fetch interview feedback");
  });
});

describe("GET /user/dashboard", () => {
  test("rejects a request without login with 401", async () => {
    const res = await request(app).get("/user/dashboard");
    expect(res.statusCode).toBe(401);
  });
});