
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import employeeRoutes from "./routes/employeeRoutes.js";
import podRoutes from "./routes/podRoutes.js";
import brandRoutes from "./routes/brandRoutes.js";
import processRoutes from "./routes/processRoutes.js";
import assignmentRoutes from "./routes/assignmentRoutes.js";
import availabilityRoutes from "./routes/availabilityRoutes.js";
import holidayRoutes from "./routes/holidayRoutes.js";
import brandProcessRuleRoutes from "./routes/brandProcessRuleRoutes.js";
import rosterRoutes from "./routes/rosterRoutes.js";
import conflictRoutes from "./routes/conflictRoutes.js";

dotenv.config();

const requiredEnvVars = ["MONGO_URI", "JWT_SECRET"];
const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key]);
if (missingEnvVars.length > 0) {
  console.error(
    `Missing required environment variables: ${missingEnvVars.join(", ")}`
  );
  process.exit(1);
}

const app = express();

const configuredOrigins = (process.env.CORS_ORIGIN || process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const defaultDevOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174"
];

const allowedOrigins = new Set([...configuredOrigins, ...defaultDevOrigins]);

const vercelProjectSlugs = configuredOrigins
  .map((origin) => {
    const match = /^https:\/\/([a-z0-9-]+)\.vercel\.app$/i.exec(origin);
    return match ? match[1].toLowerCase() : null;
  })
  .filter(Boolean);

const isOriginAllowed = (origin) => {
  if (!origin || configuredOrigins.length === 0) return true;
  const normalized = origin.trim().replace(/\/+$/, "");
  if (allowedOrigins.has(normalized)) return true;

  return vercelProjectSlugs.some((slug) => {
    const lower = normalized.toLowerCase();
    return (
      lower.startsWith(`https://${slug}-`) && lower.endsWith(".vercel.app")
    );
  });
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not allowed by CORS.`));
    },
    credentials: true
  })
);

app.use(express.json({ limit: "2mb" }));

app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/pods", podRoutes);
app.use("/api/brands", brandRoutes);
app.use("/api/processes", processRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/holidays", holidayRoutes);
app.use("/api/brand-process-rules", brandProcessRuleRoutes);
app.use("/api/rosters", rosterRoutes);
app.use("/api/conflicts", conflictRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    database:
      mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    timestamp: new Date().toISOString()
  });
});

app.get("/", (req, res) => {
  res.json({
    message: "RosterFlow API is running!",
    database: "MongoDB"
  });
});

app.use((req, res) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

app.use((err, req, res, next) => {
  const statusCode = err.statusCode || (err.message?.includes("CORS") ? 403 : 500);
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    console.error(err);
  }
  res.status(statusCode).json({
    message: err.message || "Internal server error."
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`RosterFlow server running on port ${PORT}`);
  });
};

if (process.env.NODE_ENV !== "test") {
  startServer();
}

export default app;
