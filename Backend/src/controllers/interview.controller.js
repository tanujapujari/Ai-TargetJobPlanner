const pdfParse = require("pdf-parse");

const {
    generateInterviewReport,
} = require("../services/groq.service");

const { generateResumePdf } = require("../services/ai.service");

const {
    createInterviewReport,
    getInterviewReportById,
    getAllInterviewReports,
    addTechnicalQuestion,
    addBehavioralQuestion,
    addSkillGap,
    addPreparationPlan,
    addPreparationTask,
} = require("../models/interviewReport.model");

/**
 * Generate Interview Report
 */
async function generateInterviewReportController(req, res) {
    try {
        const { selfDescription, jobDescription } = req.body;

        if (!jobDescription) {
            return res.status(400).json({
                message: "Job description is required",
            });
        }

        let resumeContent = "";
        if (req.file) {
            const parsed = await pdfParse(req.file.buffer);
            resumeContent = parsed.text.replace(/\s+/g, " ").trim();
        }

        const aiReport = await generateInterviewReport({
            resume: resumeContent,
            selfDescription,
            jobDescription,
        });

        const title = aiReport?.title || jobDescription.substring(0, 50);

        const interviewReport = await createInterviewReport({
            userId: req.user?.id,
            title,
            resume: resumeContent,
            selfDescription,
            jobDescription,
            matchScore: aiReport?.matchScore ?? 0,
        });

        const reportId = interviewReport.id;

        for (const q of aiReport?.technicalQuestions || []) {
            await addTechnicalQuestion({
                reportId,
                question: q.question,
                intention: q.intention,
                answer: q.answer,
            });
        }

        for (const q of aiReport?.behavioralQuestions || []) {
            await addBehavioralQuestion({
                reportId,
                question: q.question,
                intention: q.intention,
                answer: q.answer,
            });
        }

        for (const gap of aiReport?.skillGaps || []) {
            await addSkillGap({
                reportId,
                skill: gap.skill,
                severity: gap.severity,
            });
        }

        for (const plan of aiReport?.preparationPlan || []) {
            const addedPlan = await addPreparationPlan({
                reportId,
                day: plan.day,
                focus: plan.focus,
            });

            for (const task of plan.tasks || []) {
                await addPreparationTask({
                    planId: addedPlan.id,
                    task,
                });
            }
        }

        const completeReport = await getInterviewReportById(reportId);

        res.status(201).json({
            message: "Interview report generated successfully",
            interviewReport: completeReport,
        });
    } catch (error) {
        console.error("Generate Report Error:", error);
        res.status(500).json({
            message: "Server error",
            error: error.message,
        });
    }
}

/**
 * Get All Reports
 */
async function getAllInterviewReportsController(req, res) {
    try {
        const reports = await getAllInterviewReports(req.user?.id);
        res.status(200).json({ interviewReports: reports });
    } catch (error) {
        console.error("Get Reports Error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
}

/**
 * Get Interview Report By ID
 */
async function getInterviewReportByIdController(req, res) {
    try {
        const { interviewId } = req.params;
        const report = await getInterviewReportById(interviewId);
        if (!report) {
            return res.status(404).json({ message: "Interview report not found" });
        }
        res.status(200).json({ interviewReport: report });
    } catch (error) {
        console.error("Get Report Error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
}

/**
 * Generate Resume PDF
 */
async function generateResumePdfController(req, res) {
    try {
        const { interviewReportId } = req.params;

        const report = await getInterviewReportById(interviewReportId);
        if (!report) {
            return res.status(404).json({
                message: "Interview report not found",
            });
        }

        const pdfBuffer = await generateResumePdf({
            resume: report.resume,
            selfDescription: report.selfDescription,
            jobDescription: report.jobDescription,
        });

        if (!pdfBuffer) {
            return res.status(500).json({
                message: "Failed to generate resume PDF from AI",
            });
        }

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename=resume_${interviewReportId}.pdf`
        );
        res.send(pdfBuffer);
    } catch (error) {
        console.error("PDF Generation Error:", error);
        res.status(500).json({
            message: "Failed to generate PDF",
            error: error.message,
        });
    }
}

module.exports = {
    generateInterviewReportController,
    generateResumePdfController,
    getInterviewReportByIdController,
    getAllInterviewReportsController,
};
