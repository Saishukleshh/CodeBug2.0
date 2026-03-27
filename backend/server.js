const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure uploads folder exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// ─── Multer Config ─────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${file.fieldname}-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.jpg', '.jpeg', '.png', '.txt'];
    if (allowed.includes(path.extname(file.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, JPG, JPEG, PNG files are allowed'));
    }
  },
});

// ─── Helper: Generate Application Number ──────────────────────────────────────
function generateApplicationNumber() {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');
  return `APP-${timestamp}-${random}`;
}

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * POST /api/submit
 * Submit a new application (with optional Aadhaar document upload)
 */
app.post('/api/submit', upload.single('aadhar_doc'), async (req, res) => {
  try {
    const {
      aadhar_name,
      aadhar_number,
      pan_name,
      pan_number,
      dl_name,
      dl_number,
    } = req.body;

    // Basic validation
    if (!aadhar_name || !aadhar_number || !pan_name || !pan_number || !dl_name || !dl_number) {
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    }

    const application_number = generateApplicationNumber();
    const aadhar_doc_path = req.file ? req.file.filename : null;

    const sql = `
      INSERT INTO applications
        (application_number, aadhar_name, aadhar_number, aadhar_doc_path, pan_name, pan_number, dl_name, dl_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await db.execute(sql, [
      application_number,
      aadhar_name,
      aadhar_number,
      aadhar_doc_path,
      pan_name,
      pan_number,
      dl_name,
      dl_number,
    ]);

    // If a file was uploaded, register it in uploaded_documents too
    if (aadhar_doc_path) {
      await db.execute(
        `INSERT INTO uploaded_documents (application_number, doc_type, file_path) VALUES (?, 'aadhar', ?)`,
        [application_number, aadhar_doc_path]
      );
    }

    res.json({
      success: true,
      message: 'Application submitted successfully!',
      application_number,
    });
  } catch (err) {
    console.error('Submit error:', err);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

/**
 * POST /api/approve
 * Approve an application by application_number and store in approved_applications table
 */
app.post('/api/approve', async (req, res) => {
  try {
    const { application_number } = req.body;
    if (!application_number) {
      return res.status(400).json({ success: false, message: 'Application number is required.' });
    }

    // Insert into separate DB table as requested
    await db.execute(
      `INSERT IGNORE INTO approved_applications (application_number) VALUES (?)`,
      [application_number]
    );

    // Update main tracking status
    await db.execute(
      `UPDATE applications SET status = 'approved' WHERE application_number = ?`,
      [application_number]
    );

    res.json({ success: true, message: 'Application approved and moved to approved_applications DB.' });
  } catch (err) {
    console.error('Approve error:', err);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

/**
 * POST /api/reject
 * Reject an application by application_number and store in rejected_applications table
 */
app.post('/api/reject', async (req, res) => {
  try {
    const { application_number } = req.body;
    if (!application_number) {
      return res.status(400).json({ success: false, message: 'Application number is required.' });
    }

    // Insert into separate DB table as requested
    await db.execute(
      `INSERT IGNORE INTO rejected_applications (application_number, reason) VALUES (?, 'Rejected via portal')`,
      [application_number]
    );

    // Update main tracking status
    await db.execute(
      `UPDATE applications SET status = 'rejected' WHERE application_number = ?`,
      [application_number]
    );

    res.json({ success: true, message: 'Application rejected and moved to rejected_applications DB.' });
  } catch (err) {
    console.error('Reject error:', err);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

/**
 * GET /api/health
 * Simple health check for external services/RPA
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'DocVerify server is running' });
});

/**
 * GET /api/applications
 * Get all applications
 */
app.get('/api/applications', async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT * FROM applications ORDER BY submitted_at DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Fetch error:', err);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

/**
 * POST /api/console-upload
 * Console uploader endpoint — accepts 3 documents and returns application_number
 */
app.post(
  '/api/console-upload',
  upload.fields([
    { name: 'aadhar_doc', maxCount: 1 },
    { name: 'pan_doc', maxCount: 1 },
    { name: 'dl_doc', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const files = req.files || {};
      if (!files.aadhar_doc || !files.pan_doc || !files.dl_doc) {
        return res
          .status(400)
          .json({ success: false, message: 'All three documents (aadhar_doc, pan_doc, dl_doc) are required.' });
      }

      const {
        aadhar_name = 'Uploaded via Console',
        aadhar_number = '000000000000',
        pan_name = 'Uploaded via Console',
        pan_number = 'AAAAA0000A',
        dl_name = 'Uploaded via Console',
        dl_number = 'DL-00000000000000',
      } = req.body;

      const application_number = generateApplicationNumber();

      await db.execute(
        `INSERT INTO applications
          (application_number, aadhar_name, aadhar_number, aadhar_doc_path, pan_name, pan_number, dl_name, dl_number)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          application_number,
          aadhar_name,
          aadhar_number,
          files.aadhar_doc[0].filename,
          pan_name,
          pan_number,
          dl_name,
          dl_number,
        ]
      );

      // Register each document
      const docEntries = [
        ['aadhar', files.aadhar_doc[0].filename],
        ['pan', files.pan_doc[0].filename],
        ['dl', files.dl_doc[0].filename],
      ];

      for (const [docType, filePath] of docEntries) {
        await db.execute(
          `INSERT INTO uploaded_documents (application_number, doc_type, file_path) VALUES (?, ?, ?)`,
          [application_number, docType, filePath]
        );
      }

      res.json({
        success: true,
        message: 'Documents uploaded and synced with database.',
        application_number,
      });
    } catch (err) {
      console.error('Console upload error:', err);
      res.status(500).json({ success: false, message: 'Server error: ' + err.message });
    }
  }
);

/**
 * GET /api/application/:appNumber
 * Applicant Portal — look up a single application with its uploaded documents
 */
app.get('/api/application/:appNumber', async (req, res) => {
  try {
    const { appNumber } = req.params;
    if (!appNumber) {
      return res.status(400).json({ success: false, message: 'Application number is required.' });
    }

    const [[app]] = await db.execute(
      `SELECT * FROM applications WHERE application_number = ? LIMIT 1`,
      [appNumber]
    );

    if (!app) {
      return res.status(404).json({ success: false, message: 'No application found for that number.' });
    }

    const [docs] = await db.execute(
      `SELECT doc_type, file_path, uploaded_at FROM uploaded_documents WHERE application_number = ? ORDER BY uploaded_at ASC`,
      [appNumber]
    );

    res.json({ success: true, application: app, documents: docs });
  } catch (err) {
    console.error('Applicant lookup error:', err);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅  Backend server running at http://localhost:${PORT}`);
  console.log(`   Uploads folder: ${uploadsDir}\n`);
});
