/**
 * Express API Routes for Expense Tracker
 * All endpoints require JWT authentication except /auth routes
 * Database: MySQL RDS with connection pooling
 */

import { Router, type Request, type Response, type NextFunction } from "express"
import mysql from "mysql2/promise"
import jwt from "jsonwebtoken"
import bcrypt from "bcryptjs"
import { v4 as uuidv4 } from "uuid"

const router = Router()

// Create MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
})

/**
 * Middleware: Verify JWT token
 * All protected routes use this middleware
 */
const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers["authorization"]
  const token = authHeader && authHeader.split(" ")[1]

  if (!token) {
    return res.status(401).json({ error: "Access token required" })
  }

  jwt.verify(token, process.env.JWT_SECRET || "secret", (err, user) => {
    if (err) {
      return res.status(403).json({ error: "Invalid token" })
    }
    ;(req as any).user = user
    next()
  })
}

// ==================== AUTHENTICATION ====================

/**
 * POST /api/auth/signup
 * Create new user account
 */
router.post("/auth/signup", async (req: Request, res: Response) => {
  try {
    const { email, password, name, theme } = req.body

    // Validate input
    if (!email || !password || !name) {
      return res.status(400).json({ error: "Missing required fields" })
    }

    const connection = await pool.getConnection()

    // Check if user exists
    const [rows]: any = await connection.query("SELECT id FROM users WHERE email = ?", [email])
    if (rows.length > 0) {
      connection.release()
      return res.status(409).json({ error: "User already exists" })
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10)
    const userId = uuidv4()

    // Create user
    await connection.query("INSERT INTO users (id, email, password_hash, name, theme) VALUES (?, ?, ?, ?, ?)", [
      userId,
      email,
      passwordHash,
      name,
      theme || "light",
    ])

    // Initialize user progress
    await connection.query("INSERT INTO user_progress (user_id, points, level, streak) VALUES (?, 0, 1, 0)", [userId])

    // Initialize objectives
    const objectives = [
      {
        type: "daily",
        title: "Log Your First Expense",
        description: "Track at least one expense today",
        target: 1,
        points: 10,
      },
      {
        type: "daily",
        title: "Track Multiple Expenses",
        description: "Log at least 3 expenses today",
        target: 3,
        points: 20,
      },
      {
        type: "weekly",
        title: "Stay Within Budget",
        description: "Keep expenses under 80% of weekly budget",
        target: 80,
        points: 50,
      },
      {
        type: "monthly",
        title: "Consistent Logging",
        description: "Log expenses for 25 out of 30 days",
        target: 25,
        points: 100,
      },
    ]

    for (const obj of objectives) {
      await connection.query(
        "INSERT INTO objectives (user_id, type, title, description, target, current, points) VALUES (?, ?, ?, ?, ?, 0, ?)",
        [userId, obj.type, obj.title, obj.description, obj.target, obj.points],
      )
    }

    connection.release()

    // Generate JWT token
    const token = jwt.sign({ userId, email }, process.env.JWT_SECRET || "secret", {
      expiresIn: "7d",
    })

    res.json({
      token,
      user: { id: userId, email, name, theme: theme || "light" },
    })
  } catch (error) {
    console.error("Signup error:", error)
    res.status(500).json({ error: "Signup failed" })
  }
})

/**
 * POST /api/auth/login
 * Authenticate user with email and password
 */
router.post("/auth/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" })
    }

    const connection = await pool.getConnection()

    // Get user by email
    const [rows]: any = await connection.query(
      "SELECT id, email, password_hash, name, theme FROM users WHERE email = ?",
      [email],
    )

    connection.release()

    if (rows.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" })
    }

    const user = rows[0]

    // Verify password
    const passwordMatch = await bcrypt.compare(password, user.password_hash)
    if (!passwordMatch) {
      return res.status(401).json({ error: "Invalid credentials" })
    }

    // Generate token
    const token = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET || "secret", {
      expiresIn: "7d",
    })

    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, theme: user.theme },
    })
  } catch (error) {
    console.error("Login error:", error)
    res.status(500).json({ error: "Login failed" })
  }
})

// ==================== EXPENSES ====================

/**
 * GET /api/expenses
 * Get all expenses for current user with optional filtering
 */
router.get("/expenses", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const { startDate, endDate, category } = req.query

    const connection = await pool.getConnection()

    let query = "SELECT * FROM expenses WHERE user_id = ?"
    const params: any[] = [userId]

    if (startDate) {
      query += " AND date >= ?"
      params.push(startDate)
    }

    if (endDate) {
      query += " AND date <= ?"
      params.push(endDate)
    }

    if (category) {
      query += " AND category = ?"
      params.push(category)
    }

    query += " ORDER BY date DESC"

    const [rows]: any = await connection.query(query, params)
    connection.release()

    res.json(rows)
  } catch (error) {
    console.error("Get expenses error:", error)
    res.status(500).json({ error: "Failed to fetch expenses" })
  }
})

/**
 * POST /api/expenses
 * Create a new expense
 */
router.post("/expenses", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const { amount, category, frequency, description, date, isRecurring } = req.body

    if (!amount || !category || !date) {
      return res.status(400).json({ error: "Missing required fields" })
    }

    const connection = await pool.getConnection()

    const expenseId = uuidv4()
    await connection.query(
      "INSERT INTO expenses (id, user_id, amount, category, frequency, description, date, is_recurring) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [expenseId, userId, amount, category, frequency, description, date, isRecurring ? 1 : 0],
    )

    connection.release()

    res.status(201).json({ id: expenseId, amount, category, frequency, description, date, isRecurring })
  } catch (error) {
    console.error("Create expense error:", error)
    res.status(500).json({ error: "Failed to create expense" })
  }
})

/**
 * PUT /api/expenses/:id
 * Update an expense
 */
router.put("/expenses/:id", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const { id } = req.params
    const { amount, category, frequency, description, date, isRecurring } = req.body

    const connection = await pool.getConnection()

    // Verify ownership
    const [rows]: any = await connection.query("SELECT user_id FROM expenses WHERE id = ?", [id])

    if (rows.length === 0 || rows[0].user_id !== userId) {
      connection.release()
      return res.status(403).json({ error: "Not authorized" })
    }

    // Update expense
    await connection.query(
      "UPDATE expenses SET amount = ?, category = ?, frequency = ?, description = ?, date = ?, is_recurring = ? WHERE id = ?",
      [amount, category, frequency, description, date, isRecurring ? 1 : 0, id],
    )

    connection.release()
    res.json({ id, amount, category, frequency, description, date, isRecurring })
  } catch (error) {
    console.error("Update expense error:", error)
    res.status(500).json({ error: "Failed to update expense" })
  }
})

/**
 * DELETE /api/expenses/:id
 * Delete an expense
 */
router.delete("/expenses/:id", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const { id } = req.params

    const connection = await pool.getConnection()

    // Verify ownership
    const [rows]: any = await connection.query("SELECT user_id FROM expenses WHERE id = ?", [id])

    if (rows.length === 0 || rows[0].user_id !== userId) {
      connection.release()
      return res.status(403).json({ error: "Not authorized" })
    }

    await connection.query("DELETE FROM expenses WHERE id = ?", [id])
    connection.release()

    res.status(204).send()
  } catch (error) {
    console.error("Delete expense error:", error)
    res.status(500).json({ error: "Failed to delete expense" })
  }
})

// ==================== BUDGETS ====================

/**
 * GET /api/budgets
 * Get all budgets for current user
 */
router.get("/budgets", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const connection = await pool.getConnection()

    const [rows]: any = await connection.query("SELECT * FROM budgets WHERE user_id = ?", [userId])

    connection.release()
    res.json(rows)
  } catch (error) {
    console.error("Get budgets error:", error)
    res.status(500).json({ error: "Failed to fetch budgets" })
  }
})

/**
 * POST /api/budgets
 * Create a new budget
 */
router.post("/budgets", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const { category, amount, period } = req.body

    if (!category || !amount || !period) {
      return res.status(400).json({ error: "Missing required fields" })
    }

    const connection = await pool.getConnection()
    const budgetId = uuidv4()

    await connection.query("INSERT INTO budgets (id, user_id, category, amount, period) VALUES (?, ?, ?, ?, ?)", [
      budgetId,
      userId,
      category,
      amount,
      period,
    ])

    connection.release()
    res.status(201).json({ id: budgetId, category, amount, period })
  } catch (error) {
    console.error("Create budget error:", error)
    res.status(500).json({ error: "Failed to create budget" })
  }
})

/**
 * DELETE /api/budgets/:id
 * Delete a budget
 */
router.delete("/budgets/:id", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const { id } = req.params

    const connection = await pool.getConnection()

    const [rows]: any = await connection.query("SELECT user_id FROM budgets WHERE id = ?", [id])

    if (rows.length === 0 || rows[0].user_id !== userId) {
      connection.release()
      return res.status(403).json({ error: "Not authorized" })
    }

    await connection.query("DELETE FROM budgets WHERE id = ?", [id])
    connection.release()

    res.status(204).send()
  } catch (error) {
    console.error("Delete budget error:", error)
    res.status(500).json({ error: "Failed to delete budget" })
  }
})

// ==================== USER PROGRESS ====================

/**
 * GET /api/progress
 * Get current user's progress (points, level, streak, badges, rewards)
 */
router.get("/progress", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const connection = await pool.getConnection()

    const [progress]: any = await connection.query("SELECT * FROM user_progress WHERE user_id = ?", [userId])

    const [badges]: any = await connection.query("SELECT * FROM badges WHERE user_id = ?", [userId])

    const [rewards]: any = await connection.query("SELECT * FROM rewards WHERE user_id = ?", [userId])

    connection.release()

    if (progress.length === 0) {
      return res.status(404).json({ error: "Progress not found" })
    }

    res.json({
      ...progress[0],
      badges,
      rewards,
    })
  } catch (error) {
    console.error("Get progress error:", error)
    res.status(500).json({ error: "Failed to fetch progress" })
  }
})

/**
 * PUT /api/progress
 * Update user progress (points, level, streak)
 */
router.put("/progress", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId
    const { points, level, streak } = req.body

    const connection = await pool.getConnection()

    await connection.query(
      "UPDATE user_progress SET points = ?, level = ?, streak = ?, last_log_date = NOW() WHERE user_id = ?",
      [points, level, streak, userId],
    )

    connection.release()
    res.json({ points, level, streak })
  } catch (error) {
    console.error("Update progress error:", error)
    res.status(500).json({ error: "Failed to update progress" })
  }
})

// ==================== SIMILAR ROUTES FOR OTHER MODELS ====================
// (Income, Objectives, Spending Limits follow the same pattern above)

export default router
