#!/usr/bin/env node
/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║          DocVerify — Console Document Uploader               ║
 * ║  Upload 3 documents → sync with DB → receive App Number      ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * Usage:
 *   node upload.js --aadhar <path> --pan <path> --dl <path> [options]
 *
 * Options:
 *   --aadhar      Path to Aadhaar document (PDF/JPG/PNG)
 *   --pan         Path to PAN document (PDF/JPG/PNG)
 *   --dl          Path to Driving License document (PDF/JPG/PNG)
 *   --aadhar-name Name as per Aadhaar (optional)
 *   --aadhar-no   Aadhaar number (optional)
 *   --pan-name    Name as per PAN (optional)
 *   --pan-no      PAN number (optional)
 *   --dl-name     Name as per DL (optional)
 *   --dl-no       DL number (optional)
 *   --server      Backend URL (default: http://localhost:5000)
 *   --help        Show help
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

// ─── Tiny CLI arg parser ──────────────────────────────────────────────────────
function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      args[key] = val;
    }
  }
  return args;
}

// ─── Colors for terminal output ───────────────────────────────────────────────
const c = {
  reset:  '\x1b[0m',
  bold:   '\x1b[1m',
  dim:    '\x1b[2m',
  cyan:   '\x1b[36m',
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
  blue:   '\x1b[34m',
  magenta:'\x1b[35m',
};

function log(color, prefix, msg) {
  const ts = new Date().toLocaleTimeString();
  console.log(`${c.dim}[${ts}]${c.reset} ${color}${prefix}${c.reset} ${msg}`);
}

function info(msg)    { log(c.cyan,    '  INFO ', msg); }
function success(msg) { log(c.green,   '    OK ', msg); }
function warn(msg)    { log(c.yellow,  '  WARN ', msg); }
function error(msg)   { log(c.red,     ' ERROR ', msg); }
function step(n, msg) { log(c.blue,    ` STEP ${n}`, msg); }

// ─── Multipart form-data builder (no extra deps) ──────────────────────────────
function buildMultipart(fields, files) {
  const boundary = `----FormBoundary${Date.now().toString(16)}`;
  const chunks = [];

  // Text fields
  for (const [name, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${name}"\r\n\r\n` +
        `${value}\r\n`
      )
    );
  }

  // File fields
  for (const [fieldName, filePath] of Object.entries(files)) {
    const fileContent = fs.readFileSync(filePath);
    const filename = path.basename(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mimeMap = {
      '.pdf':  'application/pdf',
      '.jpg':  'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png':  'image/png',
      '.txt':  'text/plain',
    };
    const mime = mimeMap[ext] || 'application/octet-stream';

    chunks.push(
      Buffer.from(
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
        `Content-Type: ${mime}\r\n\r\n`
      ),
      fileContent,
      Buffer.from('\r\n')
    );
  }

  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  const body = Buffer.concat(chunks);
  return { boundary, body };
}

// ─── HTTP POST helper ─────────────────────────────────────────────────────────
function postMultipart(url, boundary, body) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;
    const options = {
      hostname: parsed.hostname,
      port:     parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path:     parsed.pathname + parsed.search,
      method:   'POST',
      headers: {
        'Content-Type':   `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
      },
    };

    const req = transport.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ statusCode: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ statusCode: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ─── Health check ─────────────────────────────────────────────────────────────
function checkServerHealth(url) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(url);
      const transport = parsed.protocol === 'https:' ? https : http;
      const req = transport.get(`${url}/api/health`, (res) => {
        resolve(res.statusCode === 200);
      });
      req.on('error', () => resolve(false));
      req.setTimeout(2500, () => { req.destroy(); resolve(false); });
    } catch {
      resolve(false);
    }
  });
}

// ─── Spinner ──────────────────────────────────────────────────────────────────
function createSpinner(label) {
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let i = 0;
  const interval = setInterval(() => {
    process.stdout.write(`\r${c.cyan}${frames[i++ % frames.length]}${c.reset} ${label}   `);
  }, 80);
  return {
    stop: () => {
      clearInterval(interval);
      process.stdout.write('\r' + ' '.repeat(label.length + 10) + '\r');
    },
  };
}

// ─── Show help ────────────────────────────────────────────────────────────────
function showHelp() {
  console.log(`
${c.bold}${c.cyan}DocVerify Console Uploader${c.reset}
${c.dim}Upload 3 documents and get your Application Number${c.reset}

${c.bold}Usage:${c.reset}
  node upload.js --aadhar <path> --pan <path> --dl <path> [options]

${c.bold}Required:${c.reset}
  --aadhar <path>       Path to Aadhaar document (PDF/JPG/JPEG/PNG)
  --pan    <path>       Path to PAN document
  --dl     <path>       Path to Driving License document

${c.bold}Optional:${c.reset}
  --aadhar-name <name>  Name as per Aadhaar card
  --aadhar-no   <num>   Aadhaar 12-digit number
  --pan-name    <name>  Name as per PAN card
  --pan-no      <num>   PAN number (e.g. ABCDE1234F)
  --dl-name     <name>  Name as per Driving License
  --dl-no       <num>   Driving License number
  --server      <url>   Backend server URL (default: http://localhost:5000)
  --help                Show this help message

${c.bold}Example:${c.reset}
  node upload.js \\
    --aadhar ./docs/aadhar.pdf \\
    --pan    ./docs/pan.jpg    \\
    --dl     ./docs/dl.png    \\
    --aadhar-name "Rahul Kumar Singh" --aadhar-no "123456789012" \\
    --pan-name    "RAHUL KUMAR SINGH" --pan-no    "ABCDE1234F"  \\
    --dl-name     "Rahul Kumar Singh" --dl-no     "MH01-20101234567"
`);
}

// ─── Progress bar ─────────────────────────────────────────────────────────────
function progressBar(current, total, label = '') {
  const width = 30;
  const filled = Math.round((current / total) * width);
  const bar = '█'.repeat(filled) + '░'.repeat(width - filled);
  const pct = Math.round((current / total) * 100);
  process.stdout.write(`\r${c.blue}[${bar}]${c.reset} ${pct}% ${c.dim}${label}${c.reset}   `);
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n' + c.bold + c.cyan + '╔═══════════════════════════════════════╗' + c.reset);
  console.log(c.bold + c.cyan     + '║    DocVerify Console Document Upload  ║' + c.reset);
  console.log(c.bold + c.cyan     + '╚═══════════════════════════════════════╝' + c.reset + '\n');

  const args = parseArgs(process.argv);

  if (args.help) { showHelp(); process.exit(0); }

  const serverUrl = args.server || 'http://localhost:5000';
  const endpoint = `${serverUrl}/api/console-upload`;

  // ─── Step 0: Check server ───────────────────────────────────────────────────
  step(0, 'Checking server connectivity…');
  const spinnerHealth = createSpinner('Pinging server...');
  const isHealthy = await checkServerHealth(serverUrl);
  spinnerHealth.stop();
  
  if (!isHealthy) {
    error('Backend server is not running or unreachable.');
    console.log(`\n${c.yellow}  Make sure you started the backend server:${c.reset}`);
    console.log(`  ${c.dim}cd backend && npm start${c.reset}\n`);
    process.exit(1);
  }
  success(`Connected to server at ${serverUrl}`);

  // ─── Step 1: Validate arguments ───────────────────────────────────────────
  step(1, 'Validating document paths…');

  const docPaths = {
    aadhar_doc: args.aadhar,
    pan_doc:    args.pan,
    dl_doc:     args.dl,
  };

  const missing = Object.entries(docPaths)
    .filter(([, v]) => !v)
    .map(([k]) => `--${k.replace('_doc', '')}`);

  if (missing.length > 0) {
    error(`Missing required arguments: ${missing.join(', ')}`);
    console.log(`\n${c.dim}Run with --help for usage information.${c.reset}\n`);
    process.exit(1);
  }

  // Verify files exist
  for (const [field, filePath] of Object.entries(docPaths)) {
    if (!fs.existsSync(filePath)) {
      error(`File not found: ${filePath}  (for ${field})`);
      process.exit(1);
    }
    const stats = fs.statSync(filePath);
    const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
    success(`${field.replace('_doc', '').toUpperCase().padEnd(6)} → ${path.basename(filePath)} (${sizeMB} MB)`);
  }

  // ─── Step 2: Build payload ────────────────────────────────────────────────
  step(2, 'Building multipart request…');
  const textFields = {
    aadhar_name: args['aadhar-name'] || 'Uploaded via Console',
    aadhar_number: args['aadhar-no'] || '000000000000',
    pan_name:    args['pan-name']    || 'Uploaded via Console',
    pan_number:  args['pan-no']      || 'AAAAA0000A',
    dl_name:     args['dl-name']     || 'Uploaded via Console',
    dl_number:   args['dl-no']       || 'DL-CONSOLE-00',
  };

  info('Text fields:');
  for (const [k, v] of Object.entries(textFields)) {
    console.log(`   ${c.dim}${k.padEnd(15)}${c.reset}: ${c.yellow}${v}${c.reset}`);
  }

  const { boundary, body } = buildMultipart(textFields, {
    aadhar_doc: docPaths.aadhar_doc,
    pan_doc:    docPaths.pan_doc,
    dl_doc:     docPaths.dl_doc,
  });

  const totalSize = body.length;
  info(`Total payload: ${(totalSize / 1024).toFixed(1)} KB`);

  // ─── Step 3: Upload ───────────────────────────────────────────────────────
  step(3, `Uploading to ${endpoint}…`);
  const spinner = createSpinner('Uploading documents and syncing database…');

  let result;
  try {
    result = await postMultipart(endpoint, boundary, body);
    spinner.stop();
  } catch (err) {
    spinner.stop();
    error('Network error: ' + err.message);
    console.log(`\n${c.yellow}  Make sure the backend server is running:${c.reset}`);
    console.log(`  ${c.dim}cd backend && node server.js${c.reset}\n`);
    process.exit(1);
  }

  // ─── Step 4: Result ───────────────────────────────────────────────────────
  step(4, 'Processing response…');

  if (result.statusCode === 200 && result.body && result.body.success) {
    const appNumber = result.body.application_number;
    console.log('\n' + c.bold + c.green + '  ✅  Documents uploaded and synced successfully!' + c.reset);
    console.log('\n' + '─'.repeat(50));
    console.log(c.bold + '  🔑  APPLICATION NUMBER' + c.reset);
    console.log('─'.repeat(50));
    console.log(`\n  ${c.bold}${c.magenta}  ${appNumber}  ${c.reset}\n`);
    console.log('─'.repeat(50));
    console.log(`\n  ${c.dim}Save this number to track your application status.${c.reset}`);
    console.log(`  ${c.dim}Server: ${serverUrl}${c.reset}\n`);
  } else {
    error(`Upload failed (HTTP ${result.statusCode})`);
    const msg = typeof result.body === 'object' ? result.body.message : result.body;
    console.log(`  ${c.red}${msg}${c.reset}\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('\nUnexpected error:', err.message);
  process.exit(1);
});
