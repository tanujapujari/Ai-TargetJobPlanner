const Groq = require("groq-sdk");
const puppeteer = require("puppeteer");
const crypto = require("crypto");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// Simple in-memory cache for API responses
const responseCache = new Map();
const MAX_CACHE_SIZE = 100;

// Rate limiting configuration (Groq free tier is very generous)
const RATE_LIMIT_CONFIG = {
  requestsPerMinute: 30, // Conservative, Groq allows more
  requestsPerDay: 14400, // 10 requests per minute * 1440 minutes
  minDelayBetweenRequests: 200, // 200ms between requests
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

  if (requestsThisMinute >= RATE_LIMIT_CONFIG.requestsPerMinute) {
    const waitTime = 60000 - (now - minuteResetTime);
    console.warn(`Rate limit reached. Waiting ${waitTime}ms...`);
    await new Promise((resolve) => setTimeout(resolve, waitTime));
    requestsThisMinute = 0;
    minuteResetTime = Date.now();
  }

  if (requestsThisDay >= RATE_LIMIT_CONFIG.requestsPerDay) {
    throw new Error("Daily quota exceeded. Please try again tomorrow.");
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
 * Extract JSON from text (handles markdown code blocks)
 */
function extractJSON(text) {
  // Try to find JSON code block
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    return jsonMatch[1].trim();
  }

  // Try to find raw JSON object
  const objectMatch = text.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    return objectMatch[0];
  }

  return text.trim();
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

      if (attempt < maxRetries - 1) {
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
 * Retry logic with exponential backoff for API failures
 */
async function retryWithBackoff(fn, maxRetries = 3, initialDelayMs = 1000) {
  let lastError;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt < maxRetries - 1) {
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
 * Generate interview report using Groq (Free API)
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

  const prompt = `You are an expert interview coach. Analyze this candidate's profile for a job and return ONLY a JSON object (no text before or after).

Resume: ${trimmedResume}

Self Description: ${trimmedSelfDesc}

Job: ${trimmedJobDesc}

Return ONLY this JSON structure (valid JSON only):
{
  "matchScore": 85,
  "title": "Job Title",
  "technicalQuestions": [{"question": "Q1", "intention": "why", "answer": "approach"}],
  "behavioralQuestions": [{"question": "Q1", "intention": "why", "answer": "approach"}],
  "skillGaps": [{"skill": "skill", "severity": "high"}],
  "preparationPlan": [{"day": 1, "focus": "topic", "tasks": ["task1"]}]
}`;

  // Enforce rate limiting before making request
  await enforceRateLimit();

  // Retry logic with exponential backoff
  const result = await retryWithBackoff(async () => {
    return await groq.chat.completions.create({
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      model: "llama-3.3-70b-versatile",
      temperature: 0.3, // Lower temperature for more consistent JSON
      max_tokens: 1500,
    });
  });

  const rawText = result.choices[0].message.content;
  const jsonText = extractJSON(rawText);

  let parsedResult;
  try {
    parsedResult = JSON.parse(jsonText);
  } catch (error) {
    console.error("Failed to parse JSON:", jsonText.substring(0, 200));
    throw new Error(`Invalid JSON from API: ${error.message}`);
  }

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
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });

  try {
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

    return pdfBuffer;
  } finally {
    await browser.close().catch(() => {});
  }
}

/**
 * Generate tailored resume PDF using Groq (Free API)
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

Return ONLY the HTML content (no markdown, no code blocks, just pure HTML starting with <!DOCTYPE html> or <html>)`;

  // Enforce rate limiting before making request
  await enforceRateLimit();

  // Retry logic with exponential backoff
  const result = await retryWithBackoff(async () => {
    return await groq.chat.completions.create({
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      model: "llama-3.3-70b-versatile", // Latest stable Groq model
      temperature: 0.7,
      max_tokens: 3000,
    });
  });

  const htmlContent = result.choices[0].message.content;
  const pdfBuffer = await generatePdfFromHtml(htmlContent);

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
