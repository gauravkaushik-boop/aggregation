const express = require( 'express');
const dotenv = require( 'dotenv');
const statementAPI = require( "./routes/statement.js");
const analyticsAPI = require( "./routes/analytics.js");
const documentAPI = require( "./routes/document.js");
const aggregateAAData = require("./routes/aggregator.js");
const { initializeDB } = require("./utils/db.js");


dotenv.config();
const app = express();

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