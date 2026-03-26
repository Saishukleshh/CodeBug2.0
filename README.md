# DocVerify Portal

Full-stack document verification system with React frontend, Node.js backend, and MySQL database.

## Project Structure

```
CODEhug/
├── backend/              # Node.js + Express API
│   ├── server.js         # Main server file
│   ├── db.js             # MySQL connection pool
│   ├── schema.sql        # Database schema (run once)
│   └── .env              # DB credentials (edit this!)
├── frontend/             # React application
│   └── src/
│       ├── App.js        # Main form component
│       └── App.css       # Styles
└── console-uploader/     # Node.js console program
    └── upload.js         # Upload 3 docs → get App Number
```

## Setup

### 1. Database (MySQL)

```sql
-- Run the schema in MySQL Workbench or CLI:
mysql -u root -p < backend/schema.sql
```

### 2. Backend

```bash
cd backend
# Edit .env — set your MySQL password
npm start
# Server starts at http://localhost:5000
```

### 3. Frontend

```bash
cd frontend
npm start
# Opens at http://localhost:3000
```

## Console Uploader

Upload 3 documents directly from terminal:

```bash
cd console-uploader
node upload.js --help

# Basic usage (uses placeholder text fields):
node upload.js \
  --aadhar ./docs/aadhar.pdf \
  --pan    ./docs/pan.jpg    \
  --dl     ./docs/dl.png

# With full details:
node upload.js \
  --aadhar      ./docs/aadhar.pdf \
  --pan         ./docs/pan.jpg    \
  --dl          ./docs/dl.png     \
  --aadhar-name "Your Full Name"  \
  --aadhar-no   "123456789012"    \
  --pan-name    "YOUR FULL NAME"  \
  --pan-no      "ABCDE1234F"      \
  --dl-name     "Your Full Name"  \
  --dl-no       "MH01-20101234567"
```

You will receive an **Application Number** like `APP-1711450000000-1234`.

## API Endpoints

| Method | Endpoint             | Description                        |
|--------|---------------------|------------------------------------|
| POST   | `/api/submit`        | Submit form (with optional Aadhaar file) |
| POST   | `/api/reject`        | Reject an application by number    |
| GET    | `/api/applications`  | Get all applications                |
| POST   | `/api/console-upload`| Upload 3 docs from console         |

## Form Fields

| Section         | Fields                              | Upload? |
|-----------------|-------------------------------------|---------|
| Aadhaar Card    | Name + 12-digit number              | ✅ Yes  |
| PAN Card        | Name + PAN number (ABCDE1234F)      | ❌ No   |
| Driving License | Name + License number               | ❌ No   |
