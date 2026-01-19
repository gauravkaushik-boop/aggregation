import express from 'express';
import dotenv from 'dotenv';
import statementAPI from "./internal/statement.js";
import analyticsAPI from "./internal/analytics.js";
import documentAPI from "./internal/document.js";
import { aggregateAAData } from "./aggregate.js";

dotenv.config();
const app = express();

app.use("/internal", statementAPI);
app.use("/internal", analyticsAPI);
app.use("/internal", documentAPI);

app.get('/', (req, res) => {
    res.send('Hello, World!');
});

app.get("/aa/aggregated-response", async (req, res) => {
  try {
    const data = await aggregateAAData();

    const jsonString = JSON.stringify(data);
    const sizeMB = Buffer.byteLength(jsonString) / 1024 / 1024;

    console.log("Aggregated response size (MB):", sizeMB.toFixed(2));

    res.status(200).json(data);
  } catch (err) {
    console.error("Error while aggregating data:", err.message);
    res.status(500).json({ error: "Aggregation failed" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});