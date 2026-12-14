import generateQuestion from "../utils/generateQuestions.js";
import generateAnalysis from "../utils/analyseAnswers.js";
import generateFollowupQuestion from "../utils/generateFollowups.js";
import generateFinalFeedback from "../utils/generateFinalFeedback.js";

// Replace only the Google SDK. The reference is wrapped in an arrow function
// so it is looked up when called, not when the module loads.
const mockGenerateContent = jest.fn();
jest.mock("@google/genai", () => ({
  GoogleGenAI: class {
    constructor() {
      this.models = {
        generateContent: (...args) => mockGenerateContent(...args),
      };
    }
  },
}));

beforeEach(() => {
  mockGenerateContent.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  console.error.mockRestore();
});

const fakeInterview = {
  role: "Backend Developer",
  responses: [
    { question: "What is REST?", answer: "An API style", analysis: { overallScore: 8 } },
  ],
};

const helpers = [
  {
    name: "generateQuestion",
    run: () =>
      generateQuestion({
        role: "Backend Developer",
        experience: "junior",
        difficulty: "easy",
        interviewType: "Technical",
      }),
    error: "Failed to generate interview question.",
  },
  {
    name: "generateAnalysis",
    run: () => generateAnalysis({ question: "What is REST?", answer: "An API style" }),
    error: "Failed to analyze interview response.",
  },
  {
    name: "generateFollowupQuestion",
    run: () =>
      generateFollowupQuestion({
        question: "What is REST?",
        answer: "An API style",
        missingPoints: ["HTTP methods"],
      }),
    error: "Failed to generate follow-up interview question.",
  },
  {
    name: "generateFinalFeedback",
    run: () => generateFinalFeedback(fakeInterview),
    error: "Failed to generate final interview feedback.",
  },
];

describe.each(helpers)("$name", ({ run, error }) => {
  test("parses a plain JSON response", async () => {
    mockGenerateContent.mockResolvedValue({ text: '{"result":"ok","n":1}' });

    const out = await run();

    expect(out).toEqual({ result: "ok", n: 1 });
  });

  test("strips markdown code fences before parsing", async () => {
    mockGenerateContent.mockResolvedValue({
      text: '```json\n{"result":"ok"}\n```',
    });

    const out = await run();

    expect(out).toEqual({ result: "ok" });
  });

  test("sends a prompt to the Gemini model", async () => {
    mockGenerateContent.mockResolvedValue({ text: "{}" });

    await run();

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    const arg = mockGenerateContent.mock.calls[0][0];
    expect(typeof arg.model).toBe("string");
    expect(typeof arg.contents).toBe("string");
    expect(arg.contents.length).toBeGreaterThan(0);
  });

  test("throws a clear error when the AI returns invalid JSON", async () => {
    mockGenerateContent.mockResolvedValue({ text: "Sorry, I cannot help with that." });

    await expect(run()).rejects.toThrow(error);
  });

  test("throws a clear error when the Gemini API call fails", async () => {
    mockGenerateContent.mockRejectedValue(new Error("503 unavailable"));

    await expect(run()).rejects.toThrow(error);
  });
});