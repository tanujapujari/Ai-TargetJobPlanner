const pool = require("../config/database")

// Convert DB row (snake_case) to camelCase for frontend
function normalizeReport(row) {
    if (!row) return null;
    return {
        id: row.id,
        title: row.title,
        resume: row.resume,
        selfDescription: row.self_description,
        jobDescription: row.job_description,
        matchScore: row.match_score,
        userId: row.user_id,
        createdAt: row.created_at,
    };
}

// Create interview report
async function createInterviewReport({
    title,
    jobDescription,
    resume,
    selfDescription,
    matchScore,
    userId
}) {

    const result = await pool.query(
        `INSERT INTO interview_reports
        (title, job_description, resume, self_description, match_score, user_id)
        VALUES ($1,$2,$3,$4,$5,$6)
        RETURNING *`,
        [title, jobDescription, resume, selfDescription, matchScore, userId]
    )

    return result.rows[0]
}


// Add TECHNICAL question
async function addTechnicalQuestion({
    reportId,
    question,
    intention,
    answer
}) {

    const result = await pool.query(
        `INSERT INTO technical_questions
        (report_id, question, intention, answer)
        VALUES ($1,$2,$3,$4)
        RETURNING *`,
        [reportId, question, intention, answer]
    )

    return result.rows[0]
}


// Add BEHAVIORAL question
async function addBehavioralQuestion({
    reportId,
    question,
    intention,
    answer
}) {

    const result = await pool.query(
        `INSERT INTO behavioral_questions
        (report_id, question, intention, answer)
        VALUES ($1,$2,$3,$4)
        RETURNING *`,
        [reportId, question, intention, answer]
    )

    return result.rows[0]
}


// Add skill gap
async function addSkillGap({
    reportId,
    skill,
    severity
}) {

    const result = await pool.query(
        `INSERT INTO skill_gaps
        (report_id, skill, severity)
        VALUES ($1,$2,$3)
        RETURNING *`,
        [reportId, skill, severity]
    )

    return result.rows[0]
}


// Add preparation plan
async function addPreparationPlan({
    reportId,
    day,
    focus
}) {

    const result = await pool.query(
        `INSERT INTO preparation_plans
        (report_id, day, focus)
        VALUES ($1,$2,$3)
        RETURNING *`,
        [reportId, day, focus]
    )

    return result.rows[0]
}


// Add preparation task
async function addPreparationTask({
    planId,
    task
}) {

    const result = await pool.query(
        `INSERT INTO preparation_tasks
        (plan_id, task)
        VALUES ($1,$2)
        RETURNING *`,
        [planId, task]
    )

    return result.rows[0]
}


// Get report by id
async function getInterviewReportById(id, userId) {

    const report = await pool.query(
        `SELECT * FROM interview_reports WHERE id=$1`,
        [id]
    )

    if (!report.rows[0]) return null;

    const reportData = report.rows[0];

    // Authorization check
    if (userId && reportData.user_id && reportData.user_id !== userId) {
        return null;
    }

    // Get technical questions
    const technicalQuestions = await pool.query(
        `SELECT * FROM technical_questions WHERE report_id=$1`,
        [id]
    );

    // Get behavioral questions
    const behavioralQuestions = await pool.query(
        `SELECT * FROM behavioral_questions WHERE report_id=$1`,
        [id]
    );

    // Get skill gaps
    const skillGaps = await pool.query(
        `SELECT * FROM skill_gaps WHERE report_id=$1`,
        [id]
    );

    // Get preparation plans
    const plans = await pool.query(
        `SELECT * FROM preparation_plans WHERE report_id=$1 ORDER BY day ASC`,
        [id]
    );

    let preparationPlan = [];

    for (const plan of plans.rows) {

        const tasks = await pool.query(
            `SELECT task FROM preparation_tasks WHERE plan_id=$1`,
            [plan.id]
        );

        preparationPlan.push({
            ...plan,
            tasks: tasks.rows.map(t => t.task)
        });
    }

    return {
        ...normalizeReport(reportData),
        technicalQuestions: technicalQuestions.rows,
        behavioralQuestions: behavioralQuestions.rows,
        skillGaps: skillGaps.rows,
        preparationPlan: preparationPlan
    };
}


// Get all reports for user
async function getAllInterviewReports(userId) {

    const reports = await pool.query(
        `SELECT * FROM interview_reports
        WHERE user_id=$1
        ORDER BY created_at DESC`,
        [userId]
    );

    const reportsWithData = await Promise.all(
        reports.rows.map(async (report) => {
            return await getInterviewReportById(report.id, userId);
        })
    );

    return reportsWithData;
}


module.exports = {
    createInterviewReport,
    addTechnicalQuestion,
    addBehavioralQuestion,
    addSkillGap,
    addPreparationPlan,
    addPreparationTask,
    getInterviewReportById,
    getAllInterviewReports
}
