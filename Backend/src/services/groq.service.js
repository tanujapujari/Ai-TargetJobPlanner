const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    const cleaned = text.replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned);
  }
}

async function generateInterviewReport({ resume, selfDescription, jobDescription }) {

  const prompt = `
You are a senior FAANG-level software engineering interviewer.

Analyze the candidate resume and job description carefully.

CANDIDATE RESUME:
${resume}

SELF DESCRIPTION:
${selfDescription}

JOB DESCRIPTION:
${jobDescription}

Create a professional interview preparation report.

Important rules:
- Questions must be realistic and used in real software engineering interviews.
- Avoid basic textbook questions.
- Include frontend, backend, databases, and system design questions.
- Behavioral questions should evaluate teamwork, ownership, leadership and problem solving.

MATCH SCORE GUIDELINES:
0-40 → Poor match
41-60 → Moderate match
61-80 → Good match
81-100 → Excellent match

Return ONLY valid JSON:

{
"title": "Job title",
"matchScore": number,
"technicalQuestions":[
{
"question":"technical interview question",
"intention":"why interviewer asks it",
"answer":"how candidate should answer"
}
],
"behavioralQuestions":[
{
"question":"behavioral question",
"intention":"what trait interviewer evaluates",
"answer":"how candidate should respond"
}
],
"skillGaps":[
{
"skill":"missing skill",
"severity":"low | medium | high"
}
],
"preparationPlan":[
{
"day":number,
"focus":"topic",
"tasks":["task1","task2"]
}
]
}

Requirements:
- 8 technical questions
- 5 behavioral questions
- 5 day preparation plan
`;

  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0.6
  });

  const text = completion.choices[0].message.content;

  return safeParse(text);
}



async function generateResumePdf({ resume, selfDescription, jobDescription }) {

  const prompt = `
Create a professional ATS-friendly HTML resume.

Candidate Resume:
${resume}

Self Description:
${selfDescription}

Job Description:
${jobDescription}

Rules:
- Clean professional layout
- Minimal CSS
- ATS friendly
- Modern professional style
- Should fit into 1 page when converted to PDF

Return JSON ONLY:

{
"html":"complete HTML resume"
}
`;

  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0.5
  });

  const text = completion.choices[0].message.content;

  return safeParse(text);
}

module.exports = {
  generateInterviewReport,
  generateResumePdf
};
