require("dotenv").config();
const path = require("path");
const express = require("express");
const contact = require("./api/contact");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "10kb" }));

app.post("/api/contact", contact);
app.all("/api/contact", contact); // returns 405 for other methods

app.use(express.static(path.join(__dirname, "public")));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, "public", "404.html")));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Portfolio running at http://localhost:${PORT}`));