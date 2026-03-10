const OpenAI = require("openai");
const puppeteer = require("puppeteer");
const crypto = require("crypto");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Simple in-memory cache for API responses
const responseCache = new Map();
const MAX_CACHE_SIZE = 100;

// Rate limiting configuration
const RATE_LIMIT_CONFIG = {
  requestsPerMinute: 60,
  requestsPerDay: 10000,
  minDelayBetweenRequests: 500, // 500ms between requests (OpenAI has higher limits)
};

let lastRequestTime = 0;
let requestsThisMinute = 0;
let requestsThisDay = 0;
let minuteResetTime = Date.now();
let dayResetTime = Date.now();

/**
 * Trim text to reduce token usage
 */
function trimText(text, maxWords = 500) {
  if (!text) return "";
  return text.split(/\s+/).slice(0, maxWords).join(" ");
}

/**
 * Generate cache key from input
 */
function generateCacheKey(input) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
}

/**
 * Add delay to respect rate limits
 */
async function enforceRateLimit() {
  const now = Date.now();

  // Reset counters if time periods have passed
  if (now - minuteResetTime > 60000) {
    requestsThisMinute = 0;
    minuteResetTime = now;
  }
  if (now - dayResetTime > 86400000) {
    requestsThisDay = 0;
    dayResetTime = now;
  }

  // Check if we've exceeded limits
  if (requestsThisMinute >= RATE_LIMIT_CONFIG.requestsPerMinute) {
    const waitTime = 60000 - (now - minuteResetTime);
    console.warn(`Rate limit reached. Waiting ${waitTime}ms...`);
    await new Promise((resolve) => setTimeout(resolve, waitTime));
    requestsThisMinute = 0;
    minuteResetTime = Date.now();
  }

  if (requestsThisDay >= RATE_LIMIT_CONFIG.requestsPerDay) {
    throw new Error(
      "Daily quota exceeded. Please try again tomorrow or check your OpenAI account."
    );
  }

  // Ensure minimum delay between requests
  const timeSinceLastRequest = now - lastRequestTime;
  if (timeSinceLastRequest < RATE_LIMIT_CONFIG.minDelayBetweenRequests) {
    const delayNeeded =
      RATE_LIMIT_CONFIG.minDelayBetweenRequests - timeSinceLastRequest;
    await new Promise((resolve) => setTimeout(resolve, delayNeeded));
  }

  lastRequestTime = Date.now();
  requestsThisMinute++;
  requestsThisDay++;
}

/**
 * Retry logic with exponential backoff for API failures
 */
async function retryWithBackoff(fn, maxRetries = 3, initialDelayMs = 1000) {
  let lastError;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Check if it's a rate limit error (429) or server error (5xx)
      if (error.status === 429 || (error.status >= 500 && error.status < 600)) {
        const delayMs = initialDelayMs * Math.pow(2, attempt);
        console.warn(
          `API error (${error.status}). Attempt ${attempt + 1}/${maxRetries}. Waiting ${delayMs}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      } else if (attempt < maxRetries - 1) {
        const delayMs = initialDelayMs * Math.pow(2, attempt);
        console.warn(
          `API error on attempt ${attempt + 1}/${maxRetries}. Retrying in ${delayMs}ms...`,
          error.message
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError;
}

/**
 * Generate interview report using OpenAI GPT-4
 */
async function generateInterviewReport({
  resume,
  selfDescription,
  jobDescription,
}) {
  // Trim inputs to reduce token usage
  const trimmedResume = trimText(resume, 400);
  const trimmedSelfDesc = trimText(selfDescription, 200);
  const trimmedJobDesc = trimText(jobDescription, 300);

  // Generate cache key
  const cacheKey = generateCacheKey({
    resume: trimmedResume,
    selfDescription: trimmedSelfDesc,
    jobDescription: trimmedJobDesc,
  });

  // Check cache first
  if (responseCache.has(cacheKey)) {
    console.log("Returning cached interview report");
    return responseCache.get(cacheKey);
  }

  const prompt = `You are an expert interview coach and technical recruiter. Analyze the candidate's profile against the job description and generate a comprehensive interview report.

Resume:
${trimmedResume}

Self Description:
${trimmedSelfDesc}

Job Description:
${trimmedJobDesc}

Generate a JSON response with the following structure:
{
  "matchScore": <number 0-100>,
  "title": "<job title from description>",
  "technicalQuestions": [
    {
      "question": "<specific technical question>",
      "intention": "<why ask this>",
      "answer": "<how to approach>"
    }
  ],
  "behavioralQuestions": [
    {
      "question": "<behavioral question>",
      "intention": "<why ask this>",
      "answer": "<suggested approach>"
    }
  ],
  "skillGaps": [
    {
      "skill": "<missing skill>",
      "severity": "low|medium|high"
    }
  ],
  "preparationPlan": [
    {
      "day": <number>,
      "focus": "<topic>",
      "tasks": ["<task>"]
    }
  ]
}`;

  // Enforce rate limiting before making request
  await enforceRateLimit();

  // Retry logic with exponential backoff
  const result = await retryWithBackoff(async () => {
    return await openai.chat.completions.create({
      model: "gpt-4-turbo",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 2000,
    });
  });

  const jsonText = result.choices[0].message.content;
  const parsedResult = JSON.parse(jsonText);

  // Cache the result
  if (responseCache.size >= MAX_CACHE_SIZE) {
    const firstKey = responseCache.keys().next().value;
    responseCache.delete(firstKey);
  }
  responseCache.set(cacheKey, parsedResult);

  return parsedResult;
}

/**
 * Generate PDF from HTML content
 */
async function generatePdfFromHtml(htmlContent) {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  await page.setContent(htmlContent, {
    waitUntil: "networkidle0",
  });

  const pdfBuffer = await page.pdf({
    format: "A4",
    margin: {
      top: "20mm",
      bottom: "20mm",
      left: "15mm",
      right: "15mm",
    },
  });

  await browser.close();
  return pdfBuffer;
}

/**
 * Generate tailored resume PDF using OpenAI
 */
async function generateResumePdf({ resume, selfDescription, jobDescription }) {
  // Trim inputs to reduce token usage
  const trimmedResume = trimText(resume, 400);
  const trimmedSelfDesc = trimText(selfDescription, 200);
  const trimmedJobDesc = trimText(jobDescription, 300);

  // Generate cache key
  const cacheKey = generateCacheKey({
    type: "pdf",
    resume: trimmedResume,
    selfDescription: trimmedSelfDesc,
    jobDescription: trimmedJobDesc,
  });

  // Check cache first
  if (responseCache.has(cacheKey)) {
    console.log("Returning cached resume PDF");
    return responseCache.get(cacheKey);
  }

  const prompt = `You are a professional resume writer. Create a polished, ATS-friendly HTML resume tailored for the following job.

Resume:
${trimmedResume}

Self Description:
${trimmedSelfDesc}

Job Description:
${trimmedJobDesc}

Generate well-formatted HTML with embedded CSS that:
- Tailors the resume for the job description
- Has a professional layout
- Is ATS-friendly (no fancy fonts/images)
- Uses clean semantic HTML
- Fits 1-2 pages when printed to PDF

Return ONLY a JSON object like:
{
  "html": "<complete html string with embedded CSS>"
}`;

  // Enforce rate limiting before making request
  await enforceRateLimit();

  // Retry logic with exponential backoff
  const result = await retryWithBackoff(async () => {
    return await openai.chat.completions.create({
      model: "gpt-4-turbo",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 3000,
    });
  });

  const jsonText = result.choices[0].message.content;
  const jsonContent = JSON.parse(jsonText);

  const pdfBuffer = await generatePdfFromHtml(jsonContent.html);

  // Cache the result
  if (responseCache.size >= MAX_CACHE_SIZE) {
    const firstKey = responseCache.keys().next().value;
    responseCache.delete(firstKey);
  }
  responseCache.set(cacheKey, pdfBuffer);

  return pdfBuffer;
}

module.exports = {
  generateInterviewReport,
  generateResumePdf,
};
