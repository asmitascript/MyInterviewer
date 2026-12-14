import request from "supertest";
import app from "../app.js";
import User from "../models/user.js";
import InterviewSession from "../models/interviewSession.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";

// Mock the Gemini helpers so no real AI calls happen
jest.mock("../utils/generateQuestions.js", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../utils/analyseAnswers.js", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../utils/generateFollowups.js", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../utils/generateFinalFeedback.js", () => ({
  __esModule: true,
  default: jest.fn(),
}));

beforeAll(async () => {
  await connectTestDb();
}, 60000);

afterEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
}, 60000);

const makeUser = (firstName, email) => ({
  firstName,
  lastName: "Tester",
  email,
  password: "password123",
});

// Registers + logs in a user. Returns the agent (keeps cookie) and the user's id.
const createLoggedInUser = async (firstName, email) => {
  const userData = makeUser(firstName, email);
  const agent = request.agent(app);
  await agent.post("/auth/register").send(userData);
  await agent
    .post("/auth/login")
    .send({ email: userData.email, password: userData.password });
  const user = await User.findOne({ email });
  return { agent, userId: user._id };
};

// Creates an interview session directly in the database for a given user
const createSessionFor = (userId) =>
  InterviewSession.create({
    userId,
    role: "Backend Developer",
    experience: "junior",
    difficulty: "easy",
    interviewType: "Technical",
  });

describe("Interview authorization", () => {
  let userA, userB, session;

  beforeEach(async () => {
    userA = await createLoggedInUser("Alice", "alice@example.com");
    userB = await createLoggedInUser("Bobby", "bobby@example.com");
    session = await createSessionFor(userA.userId);
  });

  test("owner can view their own session", async () => {
    const res = await userA.agent.get(`/api/interview/${session._id}`);
    expect(res.statusCode).toBe(200);
    expect(res.body._id).toBe(session._id.toString());
  });

  test("another user cannot view the session (403)", async () => {
    const res = await userB.agent.get(`/api/interview/${session._id}`);
    expect(res.statusCode).toBe(403);
    expect(res.body.message).toBe(
      "You are not authorized to access this interview"
    );
  });

  test("another user cannot pause the session (403) and status is unchanged", async () => {
    const res = await userB.agent.patch(`/api/interview/${session._id}/pause`);
    expect(res.statusCode).toBe(403);

    const fresh = await InterviewSession.findById(session._id);
    expect(fresh.status).toBe("Ongoing");
  });

  test("another user cannot delete the session (403) and it still exists", async () => {
    const res = await userB.agent.delete(`/api/interview/${session._id}/delete`);
    expect(res.statusCode).toBe(403);

    const stillThere = await InterviewSession.findById(session._id);
    expect(stillThere).not.toBeNull();
  });

  test("another user cannot submit an answer (403)", async () => {
    const res = await userB.agent
      .post(`/api/interview/${session._id}/answer`)
      .send({ answer: "my answer" });
    expect(res.statusCode).toBe(403);
  });

  test("another user cannot read the feedback (403)", async () => {
    const res = await userB.agent.get(`/api/interview/${session._id}/feedback`);
    expect(res.statusCode).toBe(403);
  });

  test("request without login is rejected (401)", async () => {
    const res = await request(app).get(`/api/interview/${session._id}`);
    expect(res.statusCode).toBe(401);
  });

  test("unknown session id returns 404", async () => {
    const fakeId = "507f1f77bcf86cd799439011";
    const res = await userA.agent.get(`/api/interview/${fakeId}`);
    expect(res.statusCode).toBe(404);
  });

  test("malformed session id returns 400", async () => {
    const res = await userA.agent.get("/api/interview/not-a-valid-id");
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Invalid request parameters");
  });
});