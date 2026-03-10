import React, { useState, useRef, useEffect } from "react";
import "../styles/home.scss";
import { useInterview } from "../hooks/useInterview";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth";

const Home = () => {
  const { loading, generateReport, reports, getReports } = useInterview();
  const { user, handleLogout } = useAuth();

  useEffect(() => {
    getReports();
  }, []);

  const [jobDescription, setJobDescription] = useState("");
  const [selfDescription, setSelfDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  const resumeInputRef = useRef();

  const navigate = useNavigate();

  const onLogout = async () => {
    await handleLogout();
    navigate("/login");
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleGenerateReport = async () => {
    if (!jobDescription.trim()) {
      alert("Please enter a job description");
      return;
    }

    const resumeFile = selectedFile || resumeInputRef.current?.files?.[0];

    if (!resumeFile && !selfDescription.trim()) {
      alert("Please upload a resume or provide a self description");
      return;
    }

    const data = await generateReport({
      jobDescription,
      selfDescription,
      resumeFile,
    });

    if (data && data.id) {
      navigate(`/interview/${data.id}`);
    } else {
      alert(
        "Error generating interview plan. Please check your inputs and try again."
      );
    }
  };

  if (loading) {
    return (
      <main className="loading-screen">
        <h1>Loading your Interview Plan...</h1>
      </main>
    );
  }

  return (
    <div className="home-container">

      {/* Header */}
      <header className="home-header">
        <div className="home-topbar">
          <span className="home-topbar__greeting">Hello, <span className="greeting-name">{user?.username}</span> 👋</span>
          <button className="home-topbar__logout" onClick={onLogout}>
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Logout
          </button>
        </div>

        <h1>
          Create Your Custom{" "}
          <span className="highlight-text">Interview Plan</span>
        </h1>

        <p className="subtitle">
          Let our AI analyze the job requirements and your profile to build a
          winning strategy.
        </p>
      </header>


      {/* Main Form */}
      <main className="home-main" style={{minHeight:0}}>

        <div className="interview-form-wrapper">

          {/* Job Description */}
          <section className="form-section left-section">

            <div className="section-header">
              <span className="section-title">
                Target Job Description
              </span>
              <span className="required-badge">REQUIRED</span>
            </div>

            <textarea
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job description here..."
              className="form-textarea job-description"
            />

          </section>


          {/* Profile */}
          <section className="form-section right-section">

            <div className="section-header">
              <span className="section-title">
                Your Profile
              </span>
            </div>


            {/* Resume Upload */}
            <div className="input-group">

              <div className="group-label">
                <span>Upload Resume</span>
              </div>

              <div
                className="file-drop-zone"
                onClick={() => resumeInputRef.current?.click()}
              >
                <p className="drop-text">
                  Click to upload or drag & drop
                </p>
                <span className="file-hint">
                  PDF (max 5MB)
                </span>
              </div>

              <input
                ref={resumeInputRef}
                onChange={handleFileChange}
                hidden
                type="file"
                accept=".pdf"
              />

              {selectedFile && (
                <div
                  style={{
                    marginTop: "10px",
                    fontSize: "14px",
                    color: "#4caf50",
                  }}
                >
                  ✓ Selected: {selectedFile.name}
                </div>
              )}

            </div>


            <div className="divider"></div>


            {/* Self Description */}
            <div className="input-group">

              <label className="group-label">
                Quick Self Description
              </label>

              <textarea
                onChange={(e) => setSelfDescription(e.target.value)}
                placeholder="Describe your experience and skills..."
                className="form-textarea self-description"
              />

            </div>


            {/* Info */}
            <div className="info-box">
              <p>
                Either a Resume or Self Description is required to generate a
                personalized interview plan.
              </p>
            </div>

          </section>

        </div>

      </main>


      {/* Generate Button */}
      <div className="action-bar">

        <span className="ai-badge">
          ✨ AI-Powered Strategy Generation
        </span>

        <button
          onClick={handleGenerateReport}
          className="btn-generate"
          disabled={loading}
        >
          ⚡ Generate My Interview Strategy
        </button>

      </div>


      {/* Recent Reports */}
      {reports?.length > 0 && (
        <section className="recent-reports">

          <h2>My Recent Interview Plans</h2>

          <ul className="reports-list">

            {reports.map((report) => (

              <li
                key={report.id}
                className="report-item"
                onClick={() => navigate(`/interview/${report.id}`)}
              >

                <h3>{report.title || "Untitled Position"}</h3>

                <p className="report-meta">
                  Generated on{" "}
                  {new Date(report.createdAt).toLocaleDateString()}
                </p>

                <p
                  className={`match-score ${
                    report.matchScore >= 80
                      ? "score--high"
                      : report.matchScore >= 60
                      ? "score--mid"
                      : "score--low"
                  }`}
                >
                  Match Score: {report.matchScore}%
                </p>

              </li>

            ))}

          </ul>

        </section>
      )}


    </div>
  )
}

export default Home;
