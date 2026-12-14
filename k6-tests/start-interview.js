import http from "k6/http";
import { check } from "k6";

const BASE_URL = "http://localhost:8080";

export default function () {
    // 1. Login
    const loginPayload = JSON.stringify({
        email: "try@gmail.com",
        password: "trypassword",
    });

    const loginParams = {
        headers: {
            "Content-Type": "application/json",
        },
    };

    const loginRes = http.post(
        `${BASE_URL}/auth/login`,
        loginPayload,
        loginParams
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

    const interviewParams = {
        headers: {
            "Content-Type": "application/json",
        },
    };

    const interviewRes = http.post(
        `${BASE_URL}/api/interview/start`,
        interviewPayload,
        interviewParams
    );

    check(interviewRes, {
        "start interview status is 201": (r) => r.status === 201,
        "interview started successfully": (r) =>
            r.json("success") === true,
    });

    console.log("START STATUS:", interviewRes.status);
    console.log("START BODY:", interviewRes.body);
}