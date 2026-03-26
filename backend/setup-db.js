/**
 * Run this script ONCE to create the database and tables.
 * Usage: node setup-db.js
 */
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function setupDatabase() {
  console.log('\n🚀  DocVerify — Database Setup\n' + '─'.repeat(40));

  // Connect WITHOUT specifying a database first
  let connection;
  try {
    connection = await mysql.createConnection({
      host:     process.env.DB_HOST     || 'localhost',
      user:     process.env.DB_USER     || 'root',
      password: process.env.DB_PASSWORD || '',
    });
    console.log('✅  Connected to MySQL server');
  } catch (err) {
    console.error('❌  Cannot connect to MySQL:', err.message);
    console.log('\n   Check your .env file:');
    console.log('   DB_HOST, DB_USER, DB_PASSWORD\n');
    process.exit(1);
  }

  const dbName = process.env.DB_NAME || 'doc_verify_db';

  try {
    // Create database
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
    console.log(`✅  Database '${dbName}' ready`);

    await connection.query(`USE \`${dbName}\``);

    // Create applications table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS applications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        application_number VARCHAR(20) UNIQUE NOT NULL,
        aadhar_name VARCHAR(255) NOT NULL,
        aadhar_number VARCHAR(12) NOT NULL,
        aadhar_doc_path VARCHAR(512),
        pan_name VARCHAR(255) NOT NULL,
        pan_number VARCHAR(10) NOT NULL,
        dl_name VARCHAR(255) NOT NULL,
        dl_number VARCHAR(20) NOT NULL,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅  Table "applications" ready');

    // Create uploaded_documents table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS uploaded_documents (
        id INT AUTO_INCREMENT PRIMARY KEY,
        application_number VARCHAR(20) NOT NULL,
        doc_type ENUM('aadhar', 'pan', 'dl') NOT NULL,
        file_path VARCHAR(512) NOT NULL,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (application_number) REFERENCES applications(application_number) ON DELETE CASCADE
      )
    `);
    console.log('✅  Table "uploaded_documents" ready');

    console.log('\n🎉  Database setup complete! You can now start the server.\n');
  } catch (err) {
    console.error('❌  Setup error:', err.message);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

setupDatabase();
