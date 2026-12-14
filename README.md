# MyInterviewer

MyInterviewer is an AI-powered interview practice platform designed to simulate structured technical, HR, and behavioral interviews. It generates interview questions, analyzes candidate responses, provides follow-up questions when required, and generates a final performance report.


## Features

- User registration and authentication
- AI-generated interview questions
- Technical, HR, and behavioral interview modes
- Configurable interview difficulty
- AI-based answer analysis and scoring
- Context-aware follow-up questions
- Final interview performance feedback
- User Dashboard, Interview history and session management
- Pause and resume functionality
- Protected routes and user-specific interview data

---


## Tech Stack

### Frontend
- React
- React Router
- CSS

### Backend
- Node.js
- Express.js
- REST APIs

### Database
- MongoDB
- Mongoose

### AI
- Google Gemini API

### Authentication
- JSON Web Tokens (JWT)
- HTTP-only Cookies

### Development Tools
- Git
- GitHub
- Visual Studio Code


## How It Works

```text
                 ┌──────────────────────┐
                 │ Configure Interview  │
                 │                      │
                 │ Role                 │
                 │ Experience           │
                 │ Difficulty           │
                 │ Interview Type       │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │   Start Interview    │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │  AI Generates        │
                 │  Interview Question  │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │   User Submits       │
                 │      Answer          │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │   Continue Interview │
                 │   Until Completion   │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │   AI Evaluates       │
                 │   Overall Performance│
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │   Final Feedback     │
                 │                      │
                 │ Scores               │
                 │ Strengths            │
                 │ Improvements         │
                 │ Summary              │
                 │ Preparation          │
                 └──────────────────────┘
```


## Interview Workflow

1. The candidate selects the interview role, experience level, difficulty, and interview type.
2. The system generates an interview question using the Gemini API.
3. The candidate submits an answer.
4. The system analyzes the response for relevance, quality, and completeness.
5. Based on the analysis, the system either generates the next question or asks a follow-up question.
6. After the interview is completed, the system generates a final performance report with scores, strengths, areas for improvement, and preparation suggestions.


## Project Structure


```text
MyInterviewer/
│
├── frontend/
│   ├── .env.example
|   |
|   |
│   ├── src/
│   │   ├── api/
│   │   |   └── interviewApi.js
|   |   |
│   │   ├── components/
│   │   |   └── FeatureCard.jsx
│   │   |   └── Features.jsx
│   │   |   └── interviewDemoCard.jsx
│   │   |   └── Progress.jsx
│   │   |   └── ProgressCard.js
|   |   |
│   │   ├── components/
│   │   |   └── Footer.jsx
│   │   |   └── MainFooter.jsx
│   │   |   └── Navbar.jsx
|   |   |
│   │   ├── context/
│   │   |   └── MyContext.jsx
|   |   |
│   │   ├── interview/
│   │   |   └── Feedback.jsx
│   │   |   └── interview.jsx
│   │   |   └── interviewSetup.jsx
|   |   |
│   │   ├── pages/
│   │   │   ├── auth/
|   |   |   |    └── Login.jsx
|   |   |   |    └── Register.jsx
│   │   │   └── user/
|   |   |   |    ├── dashboard/
|   |   |   |    ├── interviewhistory/
|   |   |   |    ├── settings/
│   │   │   |    └── User.jsx
│   │   |   └── Landpage.jsx
│   │   └── ...
│   └── ...
│
└── backend/
    ├── controllers/
    │   └── authController.js
    │   └── dashboardController.js
    │   └── interviewController.js
    │   └── userController.js
    │
    ├── middlewares/
    │   └── authMiddleware.js
    │   └── validationMiddleware.js
    ├── models/
    │   ├── interviewSession.js
    │   ├── response.js
    │   └── user.js
    │
    ├── routes/
    │   └── authRoutes.js
    │   └── interviewRoutes.js
    │   └── userRoutes.js
    │
    ├── utils/
    |   └── prompts
    |   |    └── questionPrompt.js
    │   |   └── analysisPrompt.js
    │   |   └── followupPrompt.js
    │   |    └── finalFeedbackPrompt.js
    |   └── generateQuestions.js
    │   └── analyseAnswers.js
    │   └── generateFollowups.js
    │   └── generateFinalFeedback.js
    |
    ├── validations/
    │   └── authValidation.js
    │   └── interviewValidation.js
    |
    ├── env.example
    |
    |
    └── server.js
```

> The structure may evolve as extra features are implemented.

---


## AI Integration

The Gemini API is used to provide the core AI functionality of MyInterviewer.

- Generates interview questions based on the selected interview configuration
- Analyzes candidate responses
- Determines whether a follow-up question is required
- Generates context-aware follow-up questions
- Produces a final interview performance report


## Authentication and Security

MyInterviewer implements authentication and authorization to protect user accounts and interview data.

- Passwords are securely hashed before being stored.
- JWT-based authentication is used for user sessions.
- Authentication tokens are stored using HTTP-only cookies.
- Protected routes require user authentication.
- Users can access only their own interview sessions and data.
- Environment variables are used to protect sensitive configuration and API credentials.
- CORS is configured to control cross-origin requests.


## Setup and Installation

### Prerequisites

- Node.js
- MongoDB
- Gemini API key


### Installation

1. Clone the repository.
2. Navigate to the frontend directory and install the dependencies.
3. Navigate to the backend directory and install the dependencies.
4. Create the required environment variables.
5. Start the backend server.
6. Start the frontend development server.

The application can then be accessed through the local frontend URL.


## Environment Variables

The project includes `.env.example` files that provide the required environment variable structure.

1. Create a `.env` file based on the provided `.env.example`.
2. Add the required database, authentication, and Gemini API credentials.
3. Do not commit the `.env` file or expose sensitive credentials.


## Running the Application

Start the backend server:

```bash
cd backend
npm install
npm run dev
```
Start the frontend server in different terminal:

```bash
cd frontend
npm install
npm run dev
```

## Clone the Repository

```bash
git clone https://github.com/your-username/MyInterviewer.git
cd MyInterviewer
```
---


# Usage

1. Open the application.
2. Configure an interview.
3. Select the desired:

   * Role
   * Experience level
   * Difficulty
   * Interview type
4. Start the interview.
5. Read the AI-generated question.
6. Submit your answer.
7. Continue through the interview.
8. Complete the interview session.
9. Review the AI-generated performance report.
10. Revisit previous interviews through the interviewhistory section.

---


# 📌 Current Development Status

### Implemented

* [x] Interview configuration
* [x] Interview session creation
* [x] Role-based interview setup
* [x] Experience-level selection
* [x] Difficulty selection
* [x] Interview-type selection
* [x] AI-generated interview questions
* [x] Answer submission
* [x] Interview session management
* [x] Interview completion flow
* [x] AI-generated final feedback
* [x] Overall performance scoring
* [x] Technical scoring
* [x] Communication scoring
* [x] Grammar scoring
* [x] Strengths and improvement suggestions
* [x] Suggested preparation topics
* [x] Interview history foundation
* [x] User schema
* [x] User registration/login
* [x] JWT authentication
* [x] Complete User dashboard 
* [x] Performance analytics
* [x] Protected routes
* [x] Core AI advancement
* [x] Answer specific scoring
* [x] Answer specific suggesstions
* [x] Pause/Resume interview session
* [x] Delete Session

### 🚧 In Progress

* [ ] Speech-to-text interview answers
* [ ] Voice-based interview interaction
* [ ] Duration based interview sessions
* [ ] User settings

### Planned

* [ ] Email verification
* [ ] Password reset
* [ ] More advanced performance analytics
* [ ] Personalized preparation recommendations
* [ ] Interview performance trends
* [ ] Improved AI personalization
* [ ] More interview categories



---

## Testing and Performance

### Test suite

Run with `npm test` (on Windows PowerShell: `npm.cmd test`).

Latest full run: **11 test suites, 106 tests, all passing** (about 20 s).

[keep the suite table as is]

### Coverage

Measured on the full 106-test run.

| Statements | Branches | Functions | Lines |
|---|---|---|---|
| 92.26% | 73.55% | 97.91% | 92.18% |

Coverage started at 67.79% with 48 tests. Branch coverage is lower on purpose: the remaining gaps are mostly error handlers.

| Area | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| `app.js` | 100% | 100% | 100% | 100% |
| Controllers | 87.56% | 73.46% | 100% | 87.36% |
| Middlewares | 97.43% | 100% | 100% | 97.43% |
| Models | 100% | 100% | 100% | 100% |
| Routes | 100% | 100% | 100% | 100% |
| Utils | 100% | 66.66% | 100% | 100% |
| Prompts | 88.88% | 33.33% | 80% | 88.88% |
| Validations | 100% | 100% | 100% | 100% |

The lowest-covered file is `interviewController.js` (81.81% statements, 65.27% branches), mostly error-handling paths.

### Load test

Local run, 10 s per run, about 171k requests in total, 0% errors.

| Route | 50 users | 100 users |
|---|---|---|
| Health | 6,520 req/s, P95 11 ms, P99 13 ms | 7,140 req/s, P95 16 ms, P99 17 ms |
| `GET /auth/me` | 1,099 req/s, P95 53 ms, P99 71 ms | 1,173 req/s, P95 96 ms, P99 105 ms |
| `GET /api/interview/:id` | 563 req/s, P95 102 ms, P99 115 ms | 547 req/s, P95 204 ms, P99 268 ms |
| `POST /auth/login` | 56 req/s, P95 911 ms, P99 982 ms | 51 req/s, P95 2,161 ms, P99 2,513 ms |

Login is the slowest route because of bcrypt password hashing.

### Optimization

A redundant database query was removed from the interview route.

| Metric at 100 users | Before | After |
|---|---|---|
| Requests/sec | 547 | 720 (+32%) |
| Avg latency | 184.5 ms | 140.8 ms (-24%) |
| P95 | 204.4 ms | 173.1 ms (-15%) |
| P99 | 268.3 ms | 280.3 ms (no gain, within noise) |

### Stress test

15 s per run. Each cell shows success rate and P95 latency.

| Route | 150 users | 200 users | 300 users |
|---|---|---|---|
| Health | 100%, P95 35 ms | 100%, P95 34 ms | 99.86%, P95 137 ms |
| `GET /auth/me` | 100%, P95 232 ms | 100%, P95 268 ms | 99.09%, P95 865 ms |
| `GET /api/interview/:id` | 100%, P95 303 ms | 100%, P95 399 ms | 98.6%, P95 1,458 ms |
| `POST /auth/login` | 100%, P95 2.7 s | 100%, P95 3.9 s | 80.67%, P95 13.9 s |

There were 0 errors on every route up to 200 users. Login failed first, and 300 users is the breaking point. The load generator shared the machine with the server, so this likely understates real capacity.

### CPU and memory

100 users, Node process only.

| Phase | Avg CPU | Peak RSS |
|---|---|---|
| Idle | 0% | 121 MB |
| `GET /auth/me` | 114% | 287 MB |
| `GET /api/interview/:id` | 111% | 339 MB |
| `POST /auth/login` | 413% | 346 MB |

Read routes saturate a single thread. Login uses about 4 cores through bcrypt's thread pool.

### Soak test

The valid portion is the first 29 minutes. Minutes 30 and 31 were discarded because the machine went to sleep.

| Metric | Result |
|---|---|
| Requests | about 518,000 at a steady ~300 req/s |
| Errors | 0% in every minute |
| Heap | flat at 36 to 39 MB |
| RSS | 250 to 341 MB, no steady climb |
| P95 latency | 145 ms in minute 1, then 27 to 78 ms |

No memory leak was observed over the run.

### Security tests

18 tests, all passing:

- Forged, tampered and `alg: none` tokens are rejected.
- NoSQL injection and mass assignment (`role`, `isAdmin`, `userId`) are blocked.
- Cookies are HttpOnly and SameSite=Strict, and Secure in production.
- CORS blocks unknown origins.
- Oversized or malformed request bodies are refused.

### Known limitations

- The interview ends after a hardcoded 3 questions. `maxQuestions: 10` is never used.
- Pause and resume return inconsistent status codes for completed interviews (200 vs 400).
- A copied token still works after logout, because JWTs are stateless.
- There is no rate limiting, so login accepts unlimited attempts.
- The app has no roles, so no role restrictions were tested.
- All performance numbers come from a local run with an in-memory database and the Gemini routes excluded. They are not production numbers.

---

# Future Vision

The goal of AI Interviewer is to evolve from a simple interview-practice application into a **personalized AI interview preparation platform**.

Future versions could help users identify recurring weaknesses across multiple interviews and generate targeted preparation plans based on their performance.

For example:

```text
Interview History
       │
       ▼
Performance Analysis
       │
       ▼
Identify Weak Areas
       │
       ▼
Personalized Preparation
       │
       ▼
Better Future Interviews
```

---

# What I Learned

This project is helping me gain practical experience with:

* Full-stack application architecture
* React-based frontend development
* REST API design
* Express.js backend development
* MongoDB data modeling
* Mongoose
* AI API integration
* Managing multi-step application workflows
* Structured AI responses
* User-specific data handling
* Dashboard and history design
* Error handling and middleware
* Building a real-world application rather than isolated features

---

## Screenshots

### Landing Page
![Landing Page](./screenshots/LandPage.png)
![Landing Page](./screenshots/LandPage2.png)

### Interview History
![Interview History](./screenshots/HistoryPage.png)

### AI Interview
![AI Interview](./screenshots/InterviewPage.png)

### Dashboard
![Dashboard](./screenshots/Dashboard.png)

### Interview Feedback
![Interview Feedback](./screenshots/FeedbackPage.png)
![Interview Feedback](./screenshots/FeedbackPage2.png)
![Interview Feedback](./screenshots/FeedbackPage3.png)

---


---

# 🤝 Contributing

Contributions, suggestions, and feedback are welcome.

If you'd like to contribute:

```bash
# Fork the repository

# Create a new branch
git checkout -b feature/your-feature

# Commit your changes
git commit -m "Add your feature"

# Push the branch
git push origin feature/your-feature
```

Then open a Pull Request.

---

# 📄 License

This project is currently developed as a personal learning and portfolio project.

A formal open-source license may be added in a future release.

---

# Author

**Asmita Chowdhury**

B.Tech Computer Science & Engineering

Interested in software engineering, AI-integrated applications and full-stack development.

---

⭐ If you find this project interesting, consider giving the repository a star!
