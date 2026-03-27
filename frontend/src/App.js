import React, { useState, useRef } from 'react';
import './App.css';
import ApplicationDashboard from './ApplicationDashboard';

const API_BASE = 'http://localhost:5000/api';

// ─── Icons ────────────────────────────────────────────────────────────────────
const UploadIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const XIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

// ─── Toast Component ──────────────────────────────────────────────────────────
function Toast({ toast, onClose }) {
  if (!toast) return null;
  const config = {
    success: { icon: '✅', title: 'Application Submitted!', cls: 'toast-success' },
    reject: { icon: '🚫', title: 'Application Rejected', cls: 'toast-reject' },
    error: { icon: '⚠️', title: 'Error', cls: 'toast-error' },
  };
  const { icon, title, cls } = config[toast.type] || config.error;

  return (
    <div className="toast-overlay">
      <div className={`toast ${cls}`}>
        <div className="toast-header">
          <span className="toast-icon">{icon}</span>
          <span className="toast-title">{title}</span>
          <button className="toast-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="toast-body">
          {toast.message}
          {toast.appNumber && (
            <span className="app-number-badge">🔑 {toast.appNumber}</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
function App() {
  const initialForm = {
    aadhar_name: '',
    aadhar_number: '',
    pan_name: '',
    pan_number: '',
    dl_name: '',
    dl_number: '',
  };

  const [page, setPage] = useState('dashboard'); // 'dashboard' | 'submit' | 'applicant'
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [aadharFile, setAadharFile] = useState(null);
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [lastAppNumber, setLastAppNumber] = useState('');
  const fileInputRef = useRef(null);

  // ─── Handlers ───────────────────────────────────────────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) setAadharFile(file);
  };

  // ─── Validation ─────────────────────────────────────────────────────────────
  const validate = () => {
    const newErrors = {};
    if (!form.aadhar_name.trim()) newErrors.aadhar_name = 'Name as per Aadhaar is required';
    if (!/^\d{12}$/.test(form.aadhar_number))
      newErrors.aadhar_number = 'Aadhaar number must be exactly 12 digits';
    if (!form.pan_name.trim()) newErrors.pan_name = 'Name as per PAN is required';
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(form.pan_number.toUpperCase()))
      newErrors.pan_number = 'Invalid PAN format (e.g., ABCDE1234F)';
    if (!form.dl_name.trim()) newErrors.dl_name = 'Name as per DL is required';
    if (!form.dl_number.trim()) newErrors.dl_number = 'Driving License number is required';
    return newErrors;
  };

  const showToast = (type, message, appNumber = '') => {
    setToast({ type, message, appNumber });
    setTimeout(() => setToast(null), 7000);
  };

  // ─── Submit ──────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) =>
        payload.append(k, k === 'pan_number' ? v.toUpperCase() : v)
      );
      if (aadharFile) payload.append('aadhar_doc', aadharFile);

      const res = await fetch(`${API_BASE}/submit`, { method: 'POST', body: payload });
      const data = await res.json();

      if (data.success) {
        setLastAppNumber(data.application_number);
        showToast(
          'success',
          'Your application has been submitted successfully. Please save your application number.',
          data.application_number
        );
        setForm(initialForm);
        setAadharFile(null);
        setErrors({});
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        showToast('error', data.message || 'Submission failed. Please try again.');
      }
    } catch (err) {
      showToast('error', 'Cannot connect to the server. Make sure the backend is running.');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Reject ──────────────────────────────────────────────────────────────────
  const handleReject = async () => {
    if (!lastAppNumber) {
      setForm(initialForm);
      setAadharFile(null);
      setErrors({});
      if (fileInputRef.current) fileInputRef.current.value = '';
      showToast('reject', 'Form has been cleared. No application was submitted.');
      return;
    }

    setRejecting(true);
    try {
      const res = await fetch(`${API_BASE}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ application_number: lastAppNumber }),
      });
      const data = await res.json();

      if (data.success) {
        showToast('reject', `Application ${lastAppNumber} has been marked as rejected.`);
        setLastAppNumber('');
        setForm(initialForm);
        setAadharFile(null);
        setErrors({});
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        showToast('error', data.message || 'Rejection failed.');
      }
    } catch {
      showToast('error', 'Cannot connect to the server. Make sure the backend is running.');
    } finally {
      setRejecting(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="app-wrapper">
      {/* Header */}
      <header className="app-header">
        <div className="header-brand">
          <div className="header-icon">🪪</div>
          <div>
            <div className="header-title">DocVerify Portal</div>
            <div className="header-subtitle">Identity Verification System</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="header-nav" aria-label="Portal navigation">
          <button
            id="nav-dashboard"
            className={`nav-tab ${page === 'dashboard' ? 'nav-tab-active' : ''}`}
            onClick={() => setPage('dashboard')}
          >
            🗂️ Application Portal
          </button>
          <button
            id="nav-submit"
            className={`nav-tab ${page === 'submit' ? 'nav-tab-active' : ''}`}
            onClick={() => setPage('submit')}
          >
            📋 Submit Application
          </button>
        </nav>

        <span className="header-badge">SECURE · ENCRYPTED</span>
      </header>

      {/* Main */}
      <main className={`main-container ${page === 'dashboard' ? 'main-no-pad' : ''}`}>

        {/* ── Application Dashboard Portal ── */}
        {page === 'dashboard' && (
          <ApplicationDashboard
            onFillForm={(appNo) => {
              setPage('submit');
            }}
          />
        )}

        {/* ── Submission Form ── */}
        {page === 'submit' && (
          <>
            <div className="page-heading">
              <h1>Document Verification Form</h1>
              <p>Please fill in the details exactly as they appear on your identity documents.</p>
            </div>

            <form className="form-card" onSubmit={handleSubmit} noValidate>

              {/* ── Aadhaar Section ── */}
              <div className="doc-section">
                <div className="section-label">
                  <span className="dot dot-aadhar" />
                  <span>Aadhaar Card</span>
                </div>

                <div className="input-row with-upload">
                  {/* Name */}
                  <div className="field">
                    <label htmlFor="aadhar_name">Name as per Aadhaar Card</label>
                    <input
                      id="aadhar_name"
                      type="text"
                      name="aadhar_name"
                      placeholder="e.g. Rahul Kumar Singh"
                      value={form.aadhar_name}
                      onChange={handleChange}
                      className={errors.aadhar_name ? 'error-field' : ''}
                      autoComplete="off"
                    />
                    {errors.aadhar_name && <span className="error-msg">{errors.aadhar_name}</span>}
                  </div>

                  {/* Number */}
                  <div className="field">
                    <label htmlFor="aadhar_number">Aadhaar Card Number</label>
                    <input
                      id="aadhar_number"
                      type="text"
                      name="aadhar_number"
                      placeholder="12-digit number (e.g. 123456789012)"
                      value={form.aadhar_number}
                      onChange={handleChange}
                      maxLength={12}
                      className={errors.aadhar_number ? 'error-field' : ''}
                      autoComplete="off"
                    />
                    {errors.aadhar_number && <span className="error-msg">{errors.aadhar_number}</span>}
                  </div>

                  {/* Upload — Aadhaar only */}
                  <div className="upload-area">
                    <label className="upload-label-text">Upload Aadhaar Doc</label>
                    <input
                      type="file"
                      id="aadhar_doc_input"
                      accept=".pdf,.jpg,.jpeg,.png"
                      style={{ display: 'none' }}
                      onChange={handleFileChange}
                      ref={fileInputRef}
                    />
                    <button
                      type="button"
                      className="upload-btn"
                      onClick={() => fileInputRef.current && fileInputRef.current.click()}
                      aria-label="Upload Aadhaar document"
                    >
                      <UploadIcon />
                      {aadharFile ? 'Change File' : 'Upload Doc'}
                    </button>
                    {aadharFile && (
                      <span className="file-name-display">✓ {aadharFile.name}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* ── PAN Section ── */}
              <div className="doc-section">
                <div className="section-label">
                  <span className="dot dot-pan" />
                  <span>PAN Card</span>
                </div>

                <div className="input-row">
                  <div className="field">
                    <label htmlFor="pan_name">Name as per PAN Card</label>
                    <input
                      id="pan_name"
                      type="text"
                      name="pan_name"
                      placeholder="e.g. RAHUL KUMAR SINGH"
                      value={form.pan_name}
                      onChange={handleChange}
                      className={errors.pan_name ? 'error-field' : ''}
                      autoComplete="off"
                    />
                    {errors.pan_name && <span className="error-msg">{errors.pan_name}</span>}
                  </div>

                  <div className="field">
                    <label htmlFor="pan_number">PAN Card Number</label>
                    <input
                      id="pan_number"
                      type="text"
                      name="pan_number"
                      placeholder="e.g. ABCDE1234F"
                      value={form.pan_number}
                      onChange={(e) => handleChange({
                        target: { name: 'pan_number', value: e.target.value.toUpperCase() }
                      })}
                      maxLength={10}
                      className={errors.pan_number ? 'error-field' : ''}
                      autoComplete="off"
                    />
                    {errors.pan_number && <span className="error-msg">{errors.pan_number}</span>}
                  </div>
                </div>
              </div>

              {/* ── Driving License Section ── */}
              <div className="doc-section">
                <div className="section-label">
                  <span className="dot dot-dl" />
                  <span>Driving License</span>
                </div>

                <div className="input-row">
                  <div className="field">
                    <label htmlFor="dl_name">Name as per Driving License</label>
                    <input
                      id="dl_name"
                      type="text"
                      name="dl_name"
                      placeholder="e.g. Rahul Kumar Singh"
                      value={form.dl_name}
                      onChange={handleChange}
                      className={errors.dl_name ? 'error-field' : ''}
                      autoComplete="off"
                    />
                    {errors.dl_name && <span className="error-msg">{errors.dl_name}</span>}
                  </div>

                  <div className="field">
                    <label htmlFor="dl_number">Driving License Number</label>
                    <input
                      id="dl_number"
                      type="text"
                      name="dl_number"
                      placeholder="e.g. MH01-2010-1234567"
                      value={form.dl_number}
                      onChange={handleChange}
                      className={errors.dl_number ? 'error-field' : ''}
                      autoComplete="off"
                    />
                    {errors.dl_number && <span className="error-msg">{errors.dl_number}</span>}
                  </div>
                </div>
              </div>

              {/* ── Action Buttons ── */}
              <div className="actions">
                <button
                  type="button"
                  id="btn-reject"
                  className="btn btn-reject"
                  onClick={handleReject}
                  disabled={rejecting || submitting}
                >
                  {rejecting ? <span className="spinner" /> : <XIcon />}
                  {rejecting ? 'Rejecting…' : 'Reject'}
                </button>

                <button
                  type="submit"
                  id="btn-submit"
                  className="btn btn-submit"
                  disabled={submitting || rejecting}
                >
                  {submitting ? <span className="spinner" /> : <CheckIcon />}
                  {submitting ? 'Submitting…' : 'Submit Application'}
                </button>
              </div>
            </form>

            {/* Last Application Number display */}
            {lastAppNumber && (
              <div className="last-app-banner">
                <span className="last-app-label">✅ Application submitted!</span>
                <span className="last-app-hint">Save this number to track your application →</span>
                <span className="last-app-number">{lastAppNumber}</span>
                <button
                  className="last-app-track-btn"
                  onClick={() => setPage('applicant')}
                >
                  🔍 Track Now
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="app-footer">
        © 2025 DocVerify Portal · All data is encrypted and stored securely.
      </footer>

      {/* Toast */}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default App;
