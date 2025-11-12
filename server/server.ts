/**
 * Express.js Backend Server for Expense Tracker
 * Connects to AWS RDS MySQL database
 * Provides RESTful API for all expense tracker features
 */

import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import apiRoutes from "./api-routes"

// Load environment variables
dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

// Middleware
app.use(express.json())
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "*",
    credentials: true,
  }),
)

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() })
})

// Mount API routes
app.use("/api", apiRoutes)

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Server error:", err)
  res.status(500).json({ error: "Internal server error" })
})

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
  console.log(`Database: ${process.env.DB_HOST}`)
})
