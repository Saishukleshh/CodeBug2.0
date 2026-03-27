import React, { useState } from 'react';
import './ApplicationDashboard.css';

const API_BASE    = 'http://localhost:5000/api';
const UPLOADS_BASE = 'http://localhost:5000/uploads';

// ─── Document type meta ───────────────────────────────────────────────────────
const DOC_META = {
  aadhar: { label: 'Aadhaar Card', icon: '🪪',  color: '#3b8beb', bg: 'rgba(59,139,235,0.08)',  border: 'rgba(59,139,235,0.35)'  },
  pan:    { label: 'PAN Card',     icon: '💳',  color: '#f0883e', bg: 'rgba(240,136,62,0.08)',  border: 'rgba(240,136,62,0.35)'  },
  dl:     { label: 'Driving License', icon: '🚗', color: '#3fb950', bg: 'rgba(63,185,80,0.08)', border: 'rgba(63,185,80,0.35)'   },
};

// ─── Placeholder card (no image yet) ─────────────────────────────────────────
function PlaceholderCard({ docType }) {
  const meta = DOC_META[docType] || { label: docType, icon: '📄', color: '#8b949e', bg: 'rgba(139,148,158,0.08)', border: 'rgba(139,148,158,0.3)' };
  return (
    <div className="adb-doc-card adb-doc-placeholder" style={{ borderColor: meta.border, background: meta.bg }}>
      <div className="adb-doc-card-label" style={{ color: meta.color }}>
        <span>{meta.icon}</span> {meta.label}
      </div>
      <div className="adb-placeholder-body">
        <div className="adb-placeholder-icon">📭</div>
        <div className="adb-placeholder-text">Not uploaded yet</div>
      </div>
    </div>
  );
}

// ─── Image Zoom Modal (Zoom on Scroll) ───────────────────────────────────────
function ZoomModal({ doc, onClose }) {
  const [scale, setScale] = useState(1);
  const url = `${UPLOADS_BASE}/${doc.file_path}`;

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY;
    setScale((prev) => {
      const next = prev - delta * 0.0015;
      return Math.min(Math.max(next, 0.5), 5); // Zoom range: 0.5x to 5x
    });
  };

  return (
    <div className="adb-zoom-overlay" onClick={onClose} onWheel={handleWheel}>
      <div className="adb-zoom-content" onClick={(e) => e.stopPropagation()}>
        <button className="adb-zoom-close" onClick={onClose}>✕</button>
        <div className="adb-zoom-img-container">
          <img 
            src={url} 
            alt="Zoomed document" 
            style={{ transform: `scale(${scale})` }} 
            className="adb-zoom-img"
          />
        </div>
        <div className="adb-zoom-info">
          Scroll to Zoom In/Out • {Math.round(scale * 100)}%
        </div>
      </div>
    </div>
  );
}

// ─── Image / file card ────────────────────────────────────────────────────────
function DocImageCard({ doc, onOpenZoom }) {
  const meta = DOC_META[doc.doc_type] || { label: doc.doc_type, icon: '📄', color: '#8b949e', bg: 'rgba(139,148,158,0.08)', border: 'rgba(139,148,158,0.3)' };
  const url  = `${UPLOADS_BASE}/${doc.file_path}`;
  const ext  = doc.file_path.split('.').pop().toLowerCase();
  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);

  return (
    <div className={`adb-doc-card ${isImage ? 'adb-clickable-card' : ''}`} style={{ borderColor: meta.border }} onClick={() => isImage && onOpenZoom(doc)}>
      <div className="adb-doc-card-label" style={{ color: meta.color, background: meta.bg }}>
        <span>{meta.icon}</span> {meta.label}
        {isImage && <span className="adb-zoom-hint">🔍 Zoom</span>}
      </div>
      <div className="adb-doc-card-body">
        {isImage ? (
          <img src={url} alt={`${doc.doc_type} document`} className="adb-doc-img" />
        ) : (
          <div className="adb-doc-file-fallback">
            <span className="adb-doc-file-icon">📎</span>
            <span className="adb-doc-file-name">{doc.file_path.split('-').pop()}</span>
            <a href={url} target="_blank" rel="noreferrer" className="adb-open-link">Open File ↗</a>
          </div>
        )}
      </div>
      <div className="adb-doc-card-footer">
        <span className="adb-doc-uploaded-badge">✓ Uploaded</span>
        {doc.uploaded_at && (
          <span className="adb-doc-date">{new Date(doc.uploaded_at).toLocaleString()}</span>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
function ApplicationDashboard({ onFillForm }) {
  const [searchQuery, setSearchQuery]   = useState('');
  const [loading, setLoading]           = useState(false);
  const [appData, setAppData]           = useState(null);   // { application, documents }
  const [error, setError]               = useState('');
  const [zoomDoc, setZoomDoc]           = useState(null);

  // ── Search ──────────────────────────────────────────────────────────────────
  const handleSearch = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim().toUpperCase();
    if (!q) { setError('Enter an application number to search.'); return; }
    setError('');
    setAppData(null);
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/application/${encodeURIComponent(q)}`);
      const data = await res.json();
      if (data.success) {
        setAppData(data);
      } else {
        setError(data.message || 'Application not found.');
      }
    } catch {
      setError('Cannot reach the server. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  // ── Actions (Approve/Reject) ────────────────────────────────────────────────
  const handleAction = async (action) => {
    if (!appNo) return;
    try {
      const res = await fetch(`${API_BASE}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ application_number: appNo }),
      });
      const data = await res.json();
      if (data.success) {
        // Refresh to show new status
        handleSearch({ preventDefault: () => {} });
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert('Failed to perform action');
    }
  };

  // ── Application Metadata ────────────────────────────────────────────────────
  const documents = appData?.documents || [];
  const appNo    = appData?.application?.application_number || null;
  const status   = appData?.application?.status || null;
  
  const statusMeta = {
    pending:  { label: 'Pending Review', color: '#f0883e', icon: '🕐' },
    approved: { label: 'Approved',        color: '#3fb950', icon: '✅' },
    rejected: { label: 'Rejected',        color: '#f85149', icon: '🚫' },
  };
  const sm = statusMeta[status] || statusMeta.pending;

  return (
    <div className="adb-wrapper">

      {/* ── TOP BAR ──────────────────────────────────────────────────────────── */}
      <div className="adb-topbar">

        {/* Left — Application Number */}
        <div className="adb-topbar-left">
          <div className="adb-appno-label">APPLICATION NUMBER</div>
          {appNo ? (
            <div className="adb-appno-value">{appNo}</div>
          ) : (
            <div className="adb-appno-empty">— Search to load —</div>
          )}
          {status && (
            <div className="adb-top-status-badge" style={{ color: sm.color, borderColor: sm.color + '44', background: sm.color + '15' }}>
              {sm.icon} {sm.label}
            </div>
          )}
        </div>

        {/* Right — Search Bar */}
        <form className="adb-search-form" onSubmit={handleSearch}>
          <div className="adb-search-wrap">
            <span className="adb-search-icon-left">🔍</span>
            <input
              id="adb-search-input"
              type="text"
              className="adb-search-input"
              placeholder="Search application number…"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setError(''); }}
              autoComplete="off"
              spellCheck={false}
            />
            {searchQuery && (
              <button type="button" className="adb-search-clear" onClick={() => { setSearchQuery(''); setAppData(null); setError(''); }}>✕</button>
            )}
          </div>
          <button id="adb-search-btn" type="submit" className="adb-search-btn" disabled={loading}>
            {loading ? <span className="adb-spinner" /> : 'Search'}
          </button>
        </form>
      </div>

      {/* Error */}
      {error && <div className="adb-error-bar">⚠️ {error}</div>}

      {/* ── DOCUMENT CARDS ──────────────────────────────────────────────────── */}
      <div className="adb-docs-section">
        {appData ? (
          <>
            <div className="adb-docs-hint">Documents uploaded dynamically per Application</div>
            <div className="adb-docs-grid">
              {documents.map((doc, idx) => (
                <DocImageCard key={idx} doc={doc} onOpenZoom={setZoomDoc} />
              ))}
            </div>
          </>
        ) : (
          <div className="adb-empty-state">
            <div className="adb-empty-icon">📂</div>
            <div className="adb-empty-title">No application loaded</div>
            <div className="adb-empty-sub">
              Search for an application number above to view all the uploaded documents.
            </div>
            {/* Generic Preview placeholders */}
            <div className="adb-docs-grid adb-docs-grid-preview">
              <PlaceholderCard docType="any" />
              <PlaceholderCard docType="any" />
              <PlaceholderCard docType="any" />
            </div>
          </div>
        )}
      </div>

      {zoomDoc && <ZoomModal doc={zoomDoc} onClose={() => setZoomDoc(null)} />}

      {/* ── FILL FORM FOOTER ────────────────────────────────────────────────── */}
      <div className="adb-footer-bar">
        <div className="adb-footer-side">
          <div className="adb-footer-hint">
            {appData
              ? `📋 Proceed to verify the documents for  ${appNo}`
              : '📋 After reviewing the documents, fill the verification form'}
          </div>
        </div>

        <div className="adb-footer-center">
          {appData && (
            <div className="adb-action-group">
              <button 
                className="adb-action-btn adb-approve-btn"
                onClick={() => handleAction('approve')}
                disabled={status === 'approved'}
              >
                ✅ Approve
              </button>
              
              <div className="adb-bottom-status" style={{ color: sm.color, borderColor: sm.color, background: sm.color + '1A' }}>
                <span className="adb-status-icon">{sm.icon}</span>
                <span className="adb-status-text">Status: <strong>{sm.label}</strong></span>
              </div>

              <button 
                className="adb-action-btn adb-reject-btn"
                onClick={() => handleAction('reject')}
                disabled={status === 'rejected'}
              >
                🚫 Reject
              </button>
            </div>
          )}
        </div>

        <div className="adb-footer-side adb-footer-right">
          <button
            id="adb-fill-form-btn"
            className="adb-fill-form-btn"
            onClick={() => onFillForm(appNo)}
          >
            📝 Fill Form
            <span className="adb-fill-form-arrow">→</span>
          </button>
        </div>
      </div>

    </div>
  );
}

export default ApplicationDashboard;
