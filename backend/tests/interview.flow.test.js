import request from "supertest";
import app from "../app.js";
import User from "../models/user.js";
import InterviewSession from "../models/interviewSession.js";
import generateQuestion from "../utils/generateQuestions.js";
import generateAnalysis from "../utils/analyseAnswers.js";
import generateFollowupQuestion from "../utils/generateFollowups.js";
import generateFinalFeedback from "../utils/generateFinalFeedback.js";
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

// Fake data that matches your Mongoose schemas
const fakeAnalysis = {
  overallScore: 8,
  technicalScore: 8,
  communicationScore: 7,
  grammarScore: 9,
  clarityScore: 8,
  relevance: "High",
  strengths: ["Clear explanation"],
  weaknesses: ["Few examples"],
  missingPoints: [],
  needsFollowUp: false,
  followUpTopic: "",
  analysisSummary: "Good answer.",
};

const fakeFinalFeedback = {
  overallScore: 8,
  technicalScore: 8,
  communicationScore: 7,
  grammarScore: 9,
  strengths: ["Solid fundamentals"],
  improvements: ["Add more examples"],
  summary: "Strong interview.",
  suggestedPreparation: ["Practice system design"],
};

const startBody = {
  role: "Backend Developer",
  experience: "junior",
  difficulty: "easy",
  interviewType: "Technical",
};

let agent;

beforeAll(async () => {
  await connectTestDb();
  // The controller prints a lot of logs; keep the test output clean
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
}, 60000);

afterAll(async () => {
  console.log.mockRestore();
  console.error.mockRestore();
  await disconnectTestDb();
}, 60000);

beforeEach(async () => {
  generateQuestion.mockReset();
  generateAnalysis.mockReset();
  generateFollowupQuestion.mockReset();
  generateFinalFeedback.mockReset();

  // Default fake answers from the "AI"
  generateQuestion.mockResolvedValue({ question: "What is a REST API?" });
  generateAnalysis.mockResolvedValue(fakeAnalysis);
  generateFollowupQuestion.mockResolvedValue({ question: "Can you give an example?" });
  generateFinalFeedback.mockResolvedValue(fakeFinalFeedback);

  // Fresh logged-in user for every test
  agent = request.agent(app);
  await agent.post("/auth/register").send({
    firstName: "Asmita",
    lastName: "Sharma",
    email: "asmita@example.com",
    password: "password123",
  });
  await agent
    .post("/auth/login")
    .send({ email: "asmita@example.com", password: "password123" });
});

afterEach(async () => {
  await clearTestDb();
});

// Helpers
const startInterview = async () => {
  const res = await agent.post("/api/interview/start").send(startBody);
  return res.body.sessionId;
};

const submit = (sessionId, answer = "My answer") =>
  agent.post(`/api/interview/${sessionId}/answer`).send({ answer });

describe("POST /api/interview/start", () => {
  test("creates a session and returns the first question", async () => {
    const res = await agent.post("/api/interview/start").send(startBody);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.questionNumber).toBe(1);
    expect(res.body.question).toBe("What is a REST API?");

    const saved = await InterviewSession.findById(res.body.sessionId);
    const user = await User.findOne({ email: "asmita@example.com" });
    expect(saved.status).toBe("Ongoing");
    expect(saved.userId.toString()).toBe(user._id.toString());
    expect(saved.responses).toHaveLength(1);
    expect(saved.responses[0].answer).toBe("");
  });

  test("rejects invalid input with 400", async () => {
    const res = await agent
      .post("/api/interview/start")
      .send({ ...startBody, experience: "wizard" });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(generateQuestion).not.toHaveBeenCalled();
  });

  test("rejects a request without login with 401", async () => {
    const res = await request(app).post("/api/interview/start").send(startBody);
    expect(res.statusCode).toBe(401);
  });

  test("returns 500 and saves nothing when the AI fails", async () => {
    generateQuestion.mockRejectedValue(new Error("Gemini down"));

    const res = await agent.post("/api/interview/start").send(startBody);

    expect(res.statusCode).toBe(500);
    expect(await InterviewSession.countDocuments()).toBe(0);
  });
});

describe("POST /api/interview/:sessionId/answer", () => {
  test("saves the answer and analysis, then returns the next question", async () => {
    const sessionId = await startInterview();
    generateQuestion.mockResolvedValue({ question: "What is middleware?" });

    const res = await submit(sessionId, "It is an API style");

    expect(res.statusCode).toBe(200);
    expect(res.body.interviewCompleted).toBe(false);
    expect(res.body.questionNumber).toBe(2);
    expect(res.body.question).toBe("What is middleware?");

    const saved = await InterviewSession.findById(sessionId);
    expect(saved.responses).toHaveLength(2);
    expect(saved.responses[0].answer).toBe("It is an API style");
    expect(saved.responses[0].analysis.overallScore).toBe(8);
    expect(saved.responses[1].answer).toBe("");
  });

  test("asks a follow-up when the analysis says something is missing", async () => {
    const sessionId = await startInterview();
    generateAnalysis.mockResolvedValueOnce({
      ...fakeAnalysis,
      needsFollowUp: true,
      missingPoints: ["HTTP methods"],
    });

    const res = await submit(sessionId);

    expect(res.statusCode).toBe(200);
    expect(res.body.question).toBe("Can you give an example?");
    expect(generateFollowupQuestion).toHaveBeenCalledTimes(1);

    const saved = await InterviewSession.findById(sessionId);
    expect(saved.responses[1].questionType).toBe("Followup");
  });

  test("never asks a follow-up to a follow-up", async () => {
    const sessionId = await startInterview();
    generateAnalysis.mockResolvedValue({
      ...fakeAnalysis,
      needsFollowUp: true,
      missingPoints: ["HTTP methods"],
    });
    generateQuestion.mockResolvedValue({ question: "A brand new question" });

    await submit(sessionId); // Q1 -> follow-up
    const res = await submit(sessionId); // Q2 (follow-up) -> normal question

    expect(res.body.question).toBe("A brand new question");
    expect(generateFollowupQuestion).toHaveBeenCalledTimes(1);

    const saved = await InterviewSession.findById(sessionId);
    expect(saved.responses[2].questionType).toBe("Normal");
  });

  test("completes the interview after the third answer and saves final feedback", async () => {
    const sessionId = await startInterview();

    await submit(sessionId, "answer one");
    await submit(sessionId, "answer two");
    const res = await submit(sessionId, "answer three");

    expect(res.statusCode).toBe(200);
    expect(res.body.interviewCompleted).toBe(true);
    expect(res.body.finalFeedback.summary).toBe("Strong interview.");
    expect(generateFinalFeedback).toHaveBeenCalledTimes(1);

    const saved = await InterviewSession.findById(sessionId);
    expect(saved.status).toBe("Completed");
    expect(saved.endedAt).not.toBeNull();
    expect(saved.finalFeedback.overallScore).toBe(8);
  });

  test("rejects an empty answer with 400", async () => {
    const sessionId = await startInterview();
    const res = await submit(sessionId, "");

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(generateAnalysis).not.toHaveBeenCalled();
  });

  test("rejects an answer after the interview is completed with 400", async () => {
    const sessionId = await startInterview();
    await submit(sessionId);
    await submit(sessionId);
    await submit(sessionId); // completes

    const res = await submit(sessionId, "one more");

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("No pending question found.");
  });

  test("returns 500 and does not save the answer when analysis fails", async () => {
    const sessionId = await startInterview();
    generateAnalysis.mockRejectedValue(new Error("Gemini down"));

    const res = await submit(sessionId, "my answer");

    expect(res.statusCode).toBe(500);
    const saved = await InterviewSession.findById(sessionId);
    expect(saved.responses[0].answer).toBe("");
  });
});

describe("GET /api/interview/:sessionId/feedback", () => {
  test("returns 400 while the interview is not completed", async () => {
    const sessionId = await startInterview();
    const res = await agent.get(`/api/interview/${sessionId}/feedback`);

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Interview is not completed yet.");
  });

  test("returns feedback and per-question analysis after completion", async () => {
    const sessionId = await startInterview();
    await submit(sessionId);
    await submit(sessionId);
    await submit(sessionId);

    const res = await agent.get(`/api/interview/${sessionId}/feedback`);

    expect(res.statusCode).toBe(200);
    expect(res.body.finalFeedback.summary).toBe("Strong interview.");
    expect(res.body.responses).toHaveLength(3);
    expect(res.body.responses[0].analysis.overallScore).toBe(8);
    expect(res.body.interview.role).toBe("Backend Developer");
  });
});

describe("Pause and resume", () => {
  test("pauses an ongoing interview and resumes it", async () => {
    const sessionId = await startInterview();

    const pauseRes = await agent.patch(`/api/interview/${sessionId}/pause`);
    expect(pauseRes.statusCode).toBe(200);
    expect(pauseRes.body.message).toBe("Interview paused");
    expect((await InterviewSession.findById(sessionId)).status).toBe("Pause");

    const resumeRes = await agent.patch(`/api/interview/${sessionId}/resume`);
    expect(resumeRes.statusCode).toBe(200);
    expect(resumeRes.body.message).toBe("Interview is Resumed");
    expect((await InterviewSession.findById(sessionId)).status).toBe("Ongoing");
  });

  test("pausing an already paused interview returns 200 with a message", async () => {
    const sessionId = await startInterview();
    await agent.patch(`/api/interview/${sessionId}/pause`);

    const res = await agent.patch(`/api/interview/${sessionId}/pause`);

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe("Interview is already Paused");
  });

  test("resuming an interview that is not paused returns 400", async () => {
    const sessionId = await startInterview();
    const res = await agent.patch(`/api/interview/${sessionId}/resume`);

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Interview is already Ongoing");
  });
});

describe("DELETE /api/interview/:sessionId/delete", () => {
  test("deletes the session, then returns 404 for it", async () => {
    const sessionId = await startInterview();

    const res = await agent.delete(`/api/interview/${sessionId}/delete`);
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe("Interview Deleted successfully");
    expect(await InterviewSession.findById(sessionId)).toBeNull();

    const again = await agent.delete(`/api/interview/${sessionId}/delete`);
    expect(again.statusCode).toBe(404);
  });
});