require("dotenv").config();
const express = require("express");
const cors = require("cors");
const contact = require("./api/contact");

const app = express();
app.use(cors({ origin: [
  "https://samrat-roy-portfolio.web.app",
  "https://samrat-roy-portfolio.firebaseapp.com",
  "http://localhost:3000",
]}));
app.use(express.json({ limit: "20kb" }));
app.use(express.static("public"));
app.post("/api/contact", contact);

app.listen(process.env.PORT || 3000, () => console.log("Server running"));