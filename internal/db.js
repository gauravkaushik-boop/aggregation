const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "gorra",
  database: process.env.DB_NAME || "aggregation_db",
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
        request_id VARCHAR(36) NOT NULL,
        timestamp DATETIME(3) NOT NULL,
        client_ip VARCHAR(45),
        method VARCHAR(10) NOT NULL,
        url VARCHAR(2048) NOT NULL,
        query_params JSON,
        http_version VARCHAR(8),
        status_code INT,
        response_time_ms INT,
        response_size_bytes INT,
        user_agent VARCHAR(255),
        process_memory_usage JSON,
        error_message TEXT,
        INDEX (request_id),
        INDEX (timestamp)
      )
    `);

    console.log("[DB] 'api_logs' table is ready");
    connection.release();
  } catch (err) {
    console.error("[DB] Failed to initialize database:", err.message);
    // process.exit(1);
  }
}

module.exports = { pool, initializeDB };
