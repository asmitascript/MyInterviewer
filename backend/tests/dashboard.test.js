import request from "supertest";
import app from "../app.js";
import User from "../models/user.js";
import InterviewSession from "../models/interviewSession.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";

beforeAll(async () => {
  await connectTestDb();
}, 60000);

beforeEach(() => {
  // The controller prints logs; keep the test output clean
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
    status: "Completed",
    ...overrides,
  });

const day = (n) => new Date(`2026-01-${String(n).padStart(2, "0")}T10:00:00Z`);

describe("GET /user/dashboard", () => {
  test("returns an empty dashboard when there are no completed interviews", async () => {
    const { agent } = await createLoggedInUser("Alice", "alice@example.com");

    const res = await agent.get("/user/dashboard");

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    const d = res.body.dashboard;
    expect(d.firstName).toBe("Alice");
    expect(d.totalInterviews).toBe(0);
    expect(d.averageScore).toBeNull();
    expect(d.bestScore).toBeNull();
    expect(d.latestScore).toBeNull();
    expect(d.performance).toEqual([]);
    expect(d.interviewTypes).toEqual({});
    expect(d.latestInterview).toBeNull();
  });

  test("counts only completed interviews", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, { status: "Completed", finalFeedback: { overallScore: 8 } });
    await makeSession(userId, { status: "Ongoing" });
    await makeSession(userId, { status: "Pause" });

    const res = await agent.get("/user/dashboard");

    expect(res.body.dashboard.totalInterviews).toBe(1);
  });

  test("calculates average, best and latest score", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, { createdAt: day(1), finalFeedback: { overallScore: 6 } });
    await makeSession(userId, { createdAt: day(2), finalFeedback: { overallScore: 10 } });
    await makeSession(userId, { createdAt: day(3), finalFeedback: { overallScore: 8 } });

    const d = (await agent.get("/user/dashboard")).body.dashboard;

    expect(d.totalInterviews).toBe(3);
    expect(d.averageScore).toBe(8);
    expect(d.bestScore).toBe(10);
    expect(d.latestScore).toBe(8); // the newest interview, not the best one
  });

  test("rounds the average score to one decimal place", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, { createdAt: day(1), finalFeedback: { overallScore: 7 } });
    await makeSession(userId, { createdAt: day(2), finalFeedback: { overallScore: 8 } });
    await makeSession(userId, { createdAt: day(3), finalFeedback: { overallScore: 8 } });

    const d = (await agent.get("/user/dashboard")).body.dashboard;

    expect(d.averageScore).toBe(7.7); // 23 / 3 = 7.666...
  });

  test("lists performance history oldest first, numbered from 1", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, { createdAt: day(3), finalFeedback: { overallScore: 9 } });
    await makeSession(userId, { createdAt: day(1), finalFeedback: { overallScore: 5 } });
    await makeSession(userId, { createdAt: day(2), finalFeedback: { overallScore: 7 } });

    const d = (await agent.get("/user/dashboard")).body.dashboard;

    expect(d.performance.map((p) => p.interview)).toEqual([1, 2, 3]);
    expect(d.performance.map((p) => p.score)).toEqual([5, 7, 9]);
  });

  test("combines strengths and improvements from all interviews", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, {
      createdAt: day(1),
      finalFeedback: { overallScore: 7, strengths: ["Clear"], improvements: ["More examples"] },
    });
    await makeSession(userId, {
      createdAt: day(2),
      finalFeedback: { overallScore: 8, strengths: ["Fast"], improvements: ["Edge cases"] },
    });

    const d = (await agent.get("/user/dashboard")).body.dashboard;

    expect(d.strengths).toEqual(["Clear", "Fast"]);
    expect(d.improvements).toEqual(["More examples", "Edge cases"]);
  });

  test("counts interviews by type", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, { interviewType: "Technical" });
    await makeSession(userId, { interviewType: "Technical" });
    await makeSession(userId, { interviewType: "HR" });

    const d = (await agent.get("/user/dashboard")).body.dashboard;

    expect(d.interviewTypes).toEqual({ Technical: 2, HR: 1 });
  });

  test("returns details of the latest interview", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId, { createdAt: day(1), role: "Old Role" });
    await makeSession(userId, {
      createdAt: day(2),
      role: "Frontend Developer",
      interviewType: "HR",
      difficulty: "hard",
      experience: "senior",
      finalFeedback: { overallScore: 9 },
    });

    const latest = (await agent.get("/user/dashboard")).body.dashboard.latestInterview;

    expect(latest.role).toBe("Frontend Developer");
    expect(latest.interviewType).toBe("HR");
    expect(latest.difficulty).toBe("hard");
    expect(latest.experience).toBe("senior");
    expect(latest.score).toBe(9);
  });

  test("treats a completed interview with no feedback as a score of 0", async () => {
    const { agent, userId } = await createLoggedInUser("Alice", "alice@example.com");
    await makeSession(userId); // no finalFeedback

    const d = (await agent.get("/user/dashboard")).body.dashboard;

    expect(d.totalInterviews).toBe(1);
    expect(d.averageScore).toBe(0);
    expect(d.latestScore).toBe(0);
    expect(d.strengths).toEqual([]);
  });

  test("never includes another user's interviews", async () => {
    const alice = await createLoggedInUser("Alice", "alice@example.com");
    const bobby = await createLoggedInUser("Bobby", "bobby@example.com");
    await makeSession(alice.userId, { finalFeedback: { overallScore: 5 } });
    await makeSession(bobby.userId, { finalFeedback: { overallScore: 10 } });

    const d = (await alice.agent.get("/user/dashboard")).body.dashboard;

    expect(d.totalInterviews).toBe(1);
    expect(d.bestScore).toBe(5);
  });

  test("returns 500 when the database query fails", async () => {
    const { agent } = await createLoggedInUser("Alice", "alice@example.com");
    jest.spyOn(InterviewSession, "find").mockImplementationOnce(() => {
      throw new Error("db down");
    });

    const res = await agent.get("/user/dashboard");

    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe("Failed to fetch dashboard data");
  });
});