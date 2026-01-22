import axios from "axios";

axios.get("http://localhost:3000/aa/aggregated-response", {
  maxContentLength: Infinity,
  maxBodyLength: Infinity
})
.then(res => {
  const sizeMB =
    Buffer.byteLength(JSON.stringify(res.data)) / 1024 / 1024;

  console.log("SUCCESS");
  console.log("Response size (MB):", sizeMB.toFixed(2));
  console.log("Keys:", Object.keys(res.data));
})
.catch(err => {
  console.error("ERROR:", err.message);
});
