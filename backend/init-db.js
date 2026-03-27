const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function initDB() {
  console.log('Initializing Database...');
  
  // Connect WITHOUT database selected first so we can create it
  let connection;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      multipleStatements: true, // Allow executing multiple queries from the file
    });
    
    console.log('✅ Connected to MySQL server');
    
    // Read the schema.sql file
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    
    console.log('⏳ Executing schema.sql to create separate tables (Applications, Approved, Rejected)...');
    
    // Execute the schema script
    await connection.query(schemaSql);
    
    console.log('✅ Database and all tables initialized successfully!');
    console.log('The following architecture is now active:');
    console.log('  1. applications');
    console.log('  2. approved_applications');
    console.log('  3. rejected_applications');
    console.log('  4. uploaded_documents');
    
  } catch (err) {
    console.error('❌ Failed to initialize database:', err.message);
  } finally {
    if (connection) await connection.end();
  }
}

initDB();
