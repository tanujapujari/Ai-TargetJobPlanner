import { useContext, useCallback } from "react";
import { InterviewContext } from "../interview.context";

import {
  generateInterviewReport,
  getInterviewReportById,
  getAllInterviewReports,
  generateResumePdf
} from "../services/interview.api";

export const useInterview = () => {

  const context = useContext(InterviewContext);

  if (!context) {
    throw new Error("useInterview must be used within an InterviewProvider");
  }

  const {
    loading,
    setLoading,
    report,
    setReport,
    reports,
    setReports
  } = context;



  /**
   * Generate Interview Report
   */
  const generateReport = useCallback(async ({
    jobDescription,
    selfDescription,
    resumeFile
  }) => {

    try {

      setLoading(true);

      const response = await generateInterviewReport({
        jobDescription,
        selfDescription,
        resumeFile
      });

      if (response?.interviewReport) {

        setReport(response.interviewReport);

        return response.interviewReport;
      }

      return null;

    } catch (error) {

      console.error(
        "Error generating report:",
        error?.response?.data || error
      );

      setReport(null);

      return null;

    } finally {

      setLoading(false);
    }

  }, [setLoading, setReport]);



  /**
   * Get Interview Report By ID
   */
  const getReportById = useCallback(async (interviewId) => {

    try {

      setLoading(true);

      const response = await getInterviewReportById(interviewId);

      if (response?.interviewReport) {

        setReport(response.interviewReport);

        return response.interviewReport;
      }

      return null;

    } catch (error) {

      console.error(
        "Error fetching report:",
        error?.response?.data || error
      );

      setReport(null);

      return null;

    } finally {

      setLoading(false);
    }

  }, [setLoading, setReport]);



  /**
   * Get All Interview Reports
   */
  const getReports = useCallback(async () => {

    try {

      setLoading(true);

      const response = await getAllInterviewReports();

      if (response?.interviewReports) {

        setReports(response.interviewReports);

        return response.interviewReports;
      }

      return [];

    } catch (error) {

      console.error(
        "Error fetching reports:",
        error?.response?.data || error
      );

      setReports([]);

      return [];

    } finally {

      setLoading(false);
    }

  }, [setLoading, setReports]);



  /**
   * Download Resume PDF
   */
const getResumePdf = useCallback(async (interviewReportId) => {

  try {

    setLoading(true);

    const blob = await generateResumePdf(interviewReportId);

    const url = window.URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = `resume_${interviewReportId}.pdf`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    window.URL.revokeObjectURL(url);

  } catch (error) {

    console.error("Error downloading resume:", error);

  } finally {

    setLoading(false);
  }

}, [setLoading]);



  return {
    loading,
    report,
    reports,
    generateReport,
    getReportById,
    getReports,
    getResumePdf
  };

};
