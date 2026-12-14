import http from "k6/http";
import { check } from "k6";

const BASE_URL = "http://localhost:8080";

export const options = {
    vus: 5,
    iterations: 5,
};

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

    const dashboardRes = http.get(
        `${BASE_URL}/user/dashboard`
    );


    check(dashboardRes, {
        "dashboard status is 200": (r) => r.status === 200,
        "dashboard request successful": (r) =>
            r.json("success") === true,
    });
}