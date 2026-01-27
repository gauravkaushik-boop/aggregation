const express = require( 'express');
const dotenv = require( 'dotenv');
const statementAPI = require( "./internal/statement.js");
const analyticsAPI = require( "./internal/analytics.js");
const documentAPI = require( "./internal/document.js");
const aggregateAAData = require("./internal/final_aggregator.js");

dotenv.config();
const app = express();

app.use( statementAPI);
app.use( analyticsAPI);
app.use(documentAPI);
app.use(aggregateAAData);



const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});