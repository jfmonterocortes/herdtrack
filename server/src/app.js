const express = require("express");
const weightRoutes = require("./routes/weights");
const animalRoutes = require("./routes/animals");
const authRoutes = require("./routes/authRoutes");
const dashboardRoutes = require("./routes/dashboard");
const helmet = require("helmet");
const cors = require("cors");
const healthEventRoutes = require("./routes/healthEvents");

const app = express();

app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173" }));
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRoutes);
app.use("/api", animalRoutes);
app.use("/api", weightRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", healthEventRoutes);


app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

module.exports = app;
