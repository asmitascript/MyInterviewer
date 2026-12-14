import http from "k6/http";
import { check } from "k6";

export const options = {
    vus: 50,
    duration: "10s",
};

export default function () {
    const payload = JSON.stringify({
        email: "try@gmail.com",
        password: "trypassword",
    });

    const params = {
        headers: {
            "Content-Type": "application/json",
        },
    };

    const res = http.post(
        "http://localhost:8080/auth/login",
        payload,
        params
    );

    check(res, {
        "login status is 200": (r) => r.status === 200,
        "login successful": (r) =>
            r.json("message") === "Login successful",
    });
}