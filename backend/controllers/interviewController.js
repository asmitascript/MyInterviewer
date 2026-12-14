import InterviewSession from "../models/interviewSession.js";

import generateQuestion from "../utils/generateQuestions.js";
import generateAnalysis from "../utils/analyseAnswers.js";
import generateFollowupQuestion from "../utils/generateFollowups.js";
import generateFinalFeedback from "../utils/generateFinalFeedback.js";
import interviewSession from "../models/interviewSession.js";



// START INTERVIEW
export const startInterview = async (req, res) => {
  try {
    const {
      role,
      experience,
      difficulty,
      interviewType,
    } = req.body;

    // Validation
    if (
      !role ||
      !experience ||
      !difficulty ||
      !interviewType
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    // Generate first interview question
    const question = await generateQuestion({
      role,
      experience,
      difficulty,
      interviewType,
      previousQuestions: [],
      previousAnalysis: [],
    });

    // Create interview session
    const interview = await InterviewSession.create({
      userId: req.user._id,
      role,
      experience,
      difficulty,
      interviewType,

      responses: [
        {
          order: 1,
          question: question.question,
          answer: "",
          questionType: "Normal",
          analysis: null,
        },
      ],
    });

    console.log({
      sessionId: interview._id,
      questionNumber: 1,
      question: question.question,
    });

    return res.status(201).json({
      success: true,
      message: "Interview started successfully.",
      sessionId: interview._id,
      questionNumber: 1,
      question: question.question,
    });
  } catch (err) {
    console.error("Start Interview Error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to start interview.",
    });
  }
};



// SUBMIT ANSWER
export const submitAnswer = async (req, res) => {
  try {

    console.log("🔥 SUBMIT ANSWER ROUTE HIT");
    console.log("params:", req.params);
    console.log("body:", req.body);

    const { sessionId } = req.params;
    const { answer } = req.body;

    // Validation
    if (!sessionId || !answer) {
      return res.status(400).json({
        success: false,
        message: "Session ID and answer are required.",
      });
    }

    // Find interview session
    const interview = await InterviewSession.findOne({
      _id: sessionId,
      userId: req.user._id,
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview session not found.",
      });
    }

    // Find current unanswered question
    const currentResponse = interview.responses.find(
      (response) => response.answer === ""
    );

    if (!currentResponse) {
      return res.status(400).json({
        success: false,
        message: "No pending question found.",
      });
    }

    // Save user's answer
    currentResponse.answer = answer;

    // Generate AI analysis
    const analysis = await generateAnalysis({
      question: currentResponse.question,
      answer,
    });

    // Save analysis
    currentResponse.analysis = analysis;

    // Check Limit
    //interview.maxQuestions 

    if (interview.currentQuestionNumber >= 3) {

      // Save latest answer and analysis before generating final feedback
      await interview.save();

      const finalFeedback = await generateFinalFeedback(interview);

      interview.finalFeedback = finalFeedback;
      interview.status = "Completed";
      interview.endedAt = new Date();

      await interview.save();

      return res.status(200).json({
        success: true,
        interviewCompleted: true,
        finalFeedback,
      });
    }


    let nextQuestion;
    let nextQuestionType = "Normal";


    // Decide whether a follow-up is appropriate
    // Only allow one follow-up for the same topic.
    if (
      currentResponse.questionType === "Normal" &&
      analysis.needsFollowUp &&
      analysis.missingPoints &&
      analysis.missingPoints.length > 0
    ) {

      nextQuestion = await generateFollowupQuestion({
        question: currentResponse.question,
        answer: currentResponse.answer,
        missingPoints: analysis.missingPoints,
      });

      nextQuestionType = "Followup";

    } else {

      // Generate a new interview question
      nextQuestion = await generateQuestion({
        role: interview.role,
        experience: interview.experience,
        difficulty: interview.difficulty,
        interviewType: interview.interviewType,
        previousQuestions: interview.responses.map(
          (response) => response.question
        ),
        previousAnalysis: interview.responses
          .filter((response) => response.analysis)
          .map((response) => response.analysis),
      });
    }


    // Increment Question Number
    interview.currentQuestionNumber++;


    // Push next question to DB
    interview.responses.push({
      order: interview.currentQuestionNumber,
      question: nextQuestion.question,
      answer: "",
      questionType: nextQuestionType,
      analysis: null,
    });


    // Save interview session
    await interview.save();

    return res.status(200).json({
      success: true,
      interviewCompleted: false,
      questionNumber: interview.currentQuestionNumber,
      question: nextQuestion.question,
    });

  } catch (err) {
    console.error("Submit Answer Error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to submit answer.",
      error: err.message,
    });
  }
};



// GET FINAL FEEDBACK
export const getFeedback = async (req, res) => {
  try {
    const { sessionId } = req.params;

    // Validation
    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: "Session ID is required.",
      });
    }

    // Find interview session belonging to logged-in user
    const interview = await InterviewSession.findOne({
      _id: sessionId,
      userId: req.user._id,
    });

    // Interview not found
    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview session not found.",
      });
    }

    // Check if interview is completed
    if (interview.status !== "Completed") {
      return res.status(400).json({
        success: false,
        message: "Interview is not completed yet.",
      });
    }

    // Check if final feedback exists
    if (!interview.finalFeedback) {
      return res.status(404).json({
        success: false,
        message: "Final feedback not found.",
      });
    }

    return res.status(200).json({
      success: true,

      // Session ID
      sessionId: interview._id,

      // =========================
      // INTERVIEW INFORMATION
      // =========================
      interview: {
        role: interview.role,
        experience: interview.experience,
        difficulty: interview.difficulty,
        interviewType: interview.interviewType,
        totalQuestions: interview.currentQuestionNumber,
        startedAt: interview.startedAt,
        endedAt: interview.endedAt,
      },


      // FINAL FEEDBACK
      finalFeedback: interview.finalFeedback,


      // QUESTION-WISE ANALYSIS
      responses: interview.responses.map((response) => ({
        order: response.order,

        question: response.question,

        answer: response.answer,

        analysis: {
          overallScore: response.analysis?.overallScore ?? 0,

          technicalScore:
            response.analysis?.technicalScore ?? 0,

          communicationScore:
            response.analysis?.communicationScore ?? 0,

          grammarScore:
            response.analysis?.grammarScore ?? 0,

          clarityScore:
            response.analysis?.clarityScore ?? 0,

          relevance:
            response.analysis?.relevance ?? "",

          strengths:
            response.analysis?.strengths ?? [],

          weaknesses:
            response.analysis?.weaknesses ?? [],

          missingPoints:
            response.analysis?.missingPoints ?? [],

          needsFollowUp:
            response.analysis?.needsFollowUp ?? false,

          followUpTopic:
            response.analysis?.followUpTopic ?? "",

          analysisSummary:
            response.analysis?.analysisSummary ?? "",
        },
      })),
    });

  } catch (err) {
    console.error("Get Feedback Error:", err);

    return res.status(500).json({
      success: false,
      message: "Failed to get final feedback.",
      error: err.message,
    });
  }
};


// // For all interview details
// export const getInterview = async (req, res) => {
//   try {
//     const interview = await InterviewSession.findById(req.params.sessionId);

//     if (!interview) {
//       return res.status(404).json({
//         message: "Interview not found",
//       });
//     }

//     res.status(200).json(interview);

//   } catch (error) {
//     console.error("Get interview error:", error);

//     res.status(500).json({
//       message: "Failed to fetch interview",
//     });
//   }
// };

// For all interview details
export const getInterview = async (req, res) => {
  try {
    // `authorised` middleware already loaded the session and checked ownership
    res.status(200).json(req.interview);
  } catch (error) {
    console.error("Get interview error:", error);

    res.status(500).json({
      message: "Failed to fetch interview",
    });
  }
};

// PAUSE SESSION
export const pauseInterview = async (req, res) => {
  try {
    const interview = await interviewSession.findById(req.params.sessionId);

    if (!interview) {
      return res.status(404).json({
        message: "Interview not found",
      });
    }

    if (interview.status === "Completed") {
      return res.status(200).json({
        message: "Interview is already Completed",
      });
    }

    if (interview.status === "Pause") {
      return res.status(200).json({
        message: "Interview is already Paused",
      });
    }

    if (interview.status === "Ongoing") {
      interview.status = "Pause";
      await interview.save();

      return res.status(200).json({
        message: "Interview paused",
      });
    }

    return res.status(400).json({
      message: "Invalid interview status",
    });

  } catch (err) {
    return res.status(500).json({
      error: err.message,
    });
  }
};


// RESUME SESSION
export const resumeInterview = async (req, res) => {
  try {
    const interview = await interviewSession.findById(
      req.params.sessionId
    );

    if (!interview) {
      return res.status(404).json({
        message: "Interview not found",
      });
    }

    if (interview.status === "Completed") {
      return res.status(400).json({
        message: "Interview is already Completed",
      });
    }

    if (interview.status === "Ongoing") {
      return res.status(400).json({
        message: "Interview is already Ongoing",
      });
    }

    if (interview.status === "Pause") {
      interview.status = "Ongoing";
      await interview.save();

      return res.status(200).json({
        message: "Interview is Resumed",
      });
    }

    return res.status(400).json({
      message: "Invalid Interview status",
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
};

// TERMINATE/DELETE SESSION
export const deleteSession = async (req, res) => {
  try {
    const interview = await interviewSession.findByIdAndDelete(
      req.params.sessionId
    );

    if (!interview) {
      return res.status(404).json({
        error: "Interview session not found",
      });
    }

    return res.status(200).json({
      message: "Interview Deleted successfully",
    });
  } catch (err) {
    return res.status(500).json({
      error: err.message,
    });
  }
};