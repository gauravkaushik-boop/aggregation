import express from 'express';
import dotenv from 'dotenv';
import statementAPI from "./internal/statement.js";
import analyticsAPI from "./internal/analytics.js";
import documentAPI from "./internal/document.js";
import { aggregateAAData } from "./internal/aggregate.js";

dotenv.config();
const app = express();



app.use("/internal", statementAPI);
app.use("/internal", analyticsAPI);
app.use("/internal", documentAPI);

app.get("/aa/aggregated-response", aggregateAAData);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});