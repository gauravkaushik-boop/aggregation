const express = require( 'express');
const dotenv = require( 'dotenv');
const statementAPI = require( "./internal/statement.js");
const analyticsAPI = require( "./internal/analytics.js");
const documentAPI = require( "./internal/document.js");
const aggregateAAData = require("./internal/final_aggregator.js");
const { initializeDB } = require("./internal/db.js");

const { requestLogger } = require("./internal/logging_middleware.js");

dotenv.config();
const app = express();

// Apply the logging middleware to all routes
app.use(requestLogger);

app.use( statementAPI);
app.use( analyticsAPI);
app.use(documentAPI);
app.use(aggregateAAData);

const PORT = process.env.PORT || 3000;

function startServer() {
  initializeDB();
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

startServer();