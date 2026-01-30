const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "gorra",
  database: process.env.DB_NAME || "aggregation_db2",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

async function initializeDB() {
  try {
    const connection = await pool.getConnection();
    console.log("[DB] Connected to MySQL");

    await connection.query(`
      CREATE TABLE IF NOT EXISTS api_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id VARCHAR(36) NOT NULL UNIQUE,
        timestamp DATETIME(3) NOT NULL,
        INDEX (request_id),
        INDEX (timestamp)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS req_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id VARCHAR(36) NOT NULL,
        log_source VARCHAR(50) NOT NULL,
        timestamp DATETIME(3) NOT NULL,
        client_ip VARCHAR(45),
        method VARCHAR(10) NOT NULL,
        url VARCHAR(2048) NOT NULL,
        query_params JSON,
        header_params JSON,
        FOREIGN KEY (request_id) 
        REFERENCES api_logs(request_id)
        ON DELETE CASCADE,
        INDEX (log_source)
      )
    `);

    // await connection.query(`
    //   CREATE TABLE IF NOT EXISTS internal_req_logs(
    //     id INT AUTO_INCREMENT PRIMARY KEY,
    //     request_id VARCHAR(36) NOT NULL,
    //     timestamp DATETIME(3) NOT NULL,
    //     method VARCHAR(10) NOT NULL,
    //     url VARCHAR(2048) NOT NULL,
    //     query_params JSON,
    //     header_params JSON,
    //     FOREIGN KEY (request_id) 
    //     REFERENCES api_logs(request_id)
    //     ON DELETE CASCADE
    //   )
    // `);

    // await connection.query(`
    //   CREATE TABLE IF NOT EXISTS document_req_logs(
    //     id INT AUTO_INCREMENT PRIMARY KEY,
    //     request_id VARCHAR(36) NOT NULL,
    //     timestamp DATETIME(3) NOT NULL,
    //     method VARCHAR(10) NOT NULL,
    //     url VARCHAR(2048) NOT NULL,
    //     query_params JSON,
    //     header_params JSON,
    //     FOREIGN KEY (request_id) 
    //     REFERENCES api_logs(request_id)
    //     ON DELETE CASCADE
    //   )
    // `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS res_logs(
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id VARCHAR(36) NOT NULL,
        log_source VARCHAR(50) NOT NULL, 
        timestamp DATETIME(3) NOT NULL,
        status_code INT,
        status VARCHAR(50),
        response_time_ms INT,
        response_size_bytes INT,
        error_message TEXT,
        payload JSON,
        FOREIGN KEY (request_id) 
        REFERENCES api_logs(request_id)
        ON DELETE CASCADE,
        INDEX (log_source)
      )
    `);

    // await connection.query(`
    //   CREATE TABLE IF NOT EXISTS internal_res_logs(
    //     id INT AUTO_INCREMENT PRIMARY KEY,
    //     request_id VARCHAR(36) NOT NULL,
    //     timestamp DATETIME(3) NOT NULL,
    //     status_code INT,
    //     status VARCHAR(50),
    //     response_time_ms INT,
    //     response_size_bytes INT,
    //     error_message TEXT,
    //     payload JSON,
    //     FOREIGN KEY (request_id) 
    //     REFERENCES api_logs(request_id)
    //     ON DELETE CASCADE
    //   )
    // `);

    // await connection.query(`
    //   CREATE TABLE IF NOT EXISTS document_res_logs(
    //     id INT AUTO_INCREMENT PRIMARY KEY,
    //     request_id VARCHAR(36) NOT NULL,
    //     timestamp DATETIME(3) NOT NULL,
    //     status_code INT,
    //     status VARCHAR(50),
    //     response_time_ms INT,
    //     response_size_bytes INT,
    //     error_message TEXT,
    //     payload JSON,
    //     FOREIGN KEY (request_id) 
    //     REFERENCES api_logs(request_id)
    //     ON DELETE CASCADE
    //   )
    // `);


    console.log("[DB] 'req_logs' table is ready");
    connection.release();
  } catch (err) {
    console.error("[DB] Failed to initialize database:", err.message);
  }
}

module.exports = { pool, initializeDB };
