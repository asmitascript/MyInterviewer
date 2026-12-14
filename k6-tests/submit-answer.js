import http from "k6/http";
import { check } from "k6";

const BASE_URL = "http://localhost:8080";

export default function () {
    // 1. Login
    const loginPayload = JSON.stringify({
        email: "try@gmail.com",
        password: "trypassword",
    });

    const loginRes = http.post(
        `${BASE_URL}/auth/login`,
        loginPayload,
        {
            headers: {
                "Content-Type": "application/json",
            },
        }
    );

    check(loginRes, {
        "login successful": (r) => r.status === 200,
    });

    // 2. Start interview
    const interviewPayload = JSON.stringify({
        role: "Software Engineer",
        experience: "fresher",
        difficulty: "medium",
        interviewType: "Technical",
        previousQuestions: [],
    });

    const interviewRes = http.post(
        `${BASE_URL}/api/interview/start`,
        interviewPayload,
        {
            headers: {
                "Content-Type": "application/json",
            },
        }
    );

    check(interviewRes, {
        "interview started": (r) => r.status === 201,
    });

    const sessionId = interviewRes.json("sessionId");

    // Stop if interview was not created
    if (!sessionId) {
        console.log("No sessionId returned");
        return;
    }

    // 3. Submit answers until interview completes
    let interviewCompleted = false;
    let questionNumber = 1;

    while (!interviewCompleted && questionNumber <= 10) {
        const answerPayload = JSON.stringify({
            sessionId: sessionId,
            answer:
                "I would first understand the requirements, break the problem into smaller components, implement the solution, and then test it with different edge cases.",
        });

        const answerRes = http.post(
            `${BASE_URL}/api/interview/${sessionId}/answer`,
            answerPayload,
            {
                headers: {
                    "Content-Type": "application/json",
                },
            }
        );

        check(answerRes, {
            "answer submitted": (r) => r.status === 200,
            "answer request successful": (r) =>
                r.json("success") === true,
        });

        const response = answerRes.json();

        interviewCompleted = response.interviewCompleted === true;

        console.log(
            `QUESTION ${questionNumber}: status=${answerRes.status}, completed=${interviewCompleted}`
        );

        questionNumber++;
    }

    // 4. Final check
    check(null, {
        "interview completed": () => interviewCompleted === true,
    });
}