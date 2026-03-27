-- Create database if not exists
CREATE DATABASE IF NOT EXISTS doc_verify_db;
USE doc_verify_db;

-- Applications table
CREATE TABLE IF NOT EXISTS applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_number VARCHAR(20) UNIQUE NOT NULL,

  -- Aadhaar details
  aadhar_name VARCHAR(255) NOT NULL,
  aadhar_number VARCHAR(12) NOT NULL,
  aadhar_doc_path VARCHAR(512),

  -- PAN details
  pan_name VARCHAR(255) NOT NULL,
  pan_number VARCHAR(10) NOT NULL,

  -- Driving License details
  dl_name VARCHAR(255) NOT NULL,
  dl_number VARCHAR(20) NOT NULL,

  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Approved Applications Table
CREATE TABLE IF NOT EXISTS approved_applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_number VARCHAR(20) UNIQUE NOT NULL,
  approved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_number) REFERENCES applications(application_number) ON DELETE CASCADE
);

-- Rejected Applications Table
CREATE TABLE IF NOT EXISTS rejected_applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_number VARCHAR(20) UNIQUE NOT NULL,
  reason TEXT,
  rejected_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_number) REFERENCES applications(application_number) ON DELETE CASCADE
);

-- Uploaded documents reference table (used by console uploader)
CREATE TABLE IF NOT EXISTS uploaded_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_number VARCHAR(20) NOT NULL,
  doc_type ENUM('aadhar', 'pan', 'dl') NOT NULL,
  file_path VARCHAR(512) NOT NULL,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_number) REFERENCES applications(application_number) ON DELETE CASCADE
);
