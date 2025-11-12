import { storage } from "./storage"
import type { User, UserProgress } from "./types"

/**
 * Authentication module for the expense tracker
 * Handles user login, signup, and admin authentication
 * Manages user session state in localStorage
 */
export const auth = {
  /**
   * Authenticates user with email and password
   * Returns user object if credentials match, null otherwise
   */
  login: (email: string, password: string): User | null => {
    const user = storage.getUser()
    const storedPassword = storage.getPassword()

    if (user && user.email === email && storedPassword === password) {
      return user
    }

    return null
  },

  /**
   * Creates a new user account
   * Initializes user data, progress, and default objectives
   * Returns the newly created user
   */
  signup: (email: string, password: string, name: string, theme: "light" | "dark"): User => {
    const newUser: User = {
      id: crypto.randomUUID(),
      email,
      name,
      theme,
      createdAt: new Date().toISOString(),
      password,
    }

    // Initialize empty progress with default avatar settings
    const initialProgress: UserProgress = {
      points: 0,
      level: 1,
      streak: 0,
      lastLogDate: null,
      badges: [],
      rewards: [],
      avatarSettings: {
        selectedFace: "face-male-1",
        selectedOutfit: "outfit-casual",
        selectedShoes: "shoes-sneakers",
        selectedHeaddress: "headdress-none",
        selectedBackground: "bg-simple",
        cosmetics: [],
      },
    }

    // Save user data to storage
    storage.setUser(newUser)
    storage.setPassword(password)
    storage.setProgress(initialProgress)

    // Create initial objectives for user
    initializeObjectives()

    return newUser
  },

  /**
   * Clears all user data and ends session
   */
  logout: () => {
    storage.clearAll()
  },

  /**
   * Gets the currently logged-in user
   * Returns null if no user is authenticated
   */
  getCurrentUser: (): User | null => {
    return storage.getUser()
  },

  /**
   * Checks if a user is currently authenticated
   */
  isAuthenticated: (): boolean => {
    return storage.getUser() !== null
  },

  /**
   * Admin login - creates demo admin account if it doesn't exist
   * Admin credentials: admin@expensetracker.com / 0487
   * Useful for testing and demonstrations
   */
  loginAsAdmin: () => {
    let user = storage.getUser()

    // Create admin account if it doesn't exist
    if (!user) {
      const adminUser: User = {
        id: crypto.randomUUID(),
        email: "admin@expensetracker.com",
        name: "Admin",
        theme: "dark",
        createdAt: new Date().toISOString(),
        password: "0487",
      }

      // Initialize admin with high stats for demonstration
      const initialProgress: UserProgress = {
        points: 9999,
        level: 99,
        streak: 365,
        lastLogDate: new Date().toISOString(),
        badges: [],
        rewards: [],
        avatarSettings: {
          selectedFace: "face-male-1",
          selectedOutfit: "outfit-casual",
          selectedShoes: "shoes-sneakers",
          selectedHeaddress: "headdress-none",
          selectedBackground: "bg-simple",
          cosmetics: [],
        },
      }

      storage.setUser(adminUser)
      storage.setPassword("0487")
      storage.setProgress(initialProgress)
      initializeObjectives()
      user = adminUser
    }

    // Flag session as admin
    storage.setAdminSession(true)
    return user
  },

  /**
   * Checks if current session is admin
   */
  isAdmin: (): boolean => {
    return storage.getAdminSession()
  },
}

/**
 * Initializes default objectives for new users
 * Creates daily, weekly, and monthly objectives
 */
function initializeObjectives() {
  const objectives = [
    {
      id: crypto.randomUUID(),
      type: "daily" as const,
      title: "Log Your First Expense",
      description: "Track at least one expense today",
      target: 1,
      current: 0,
      completed: false,
      points: 10,
    },
    {
      id: crypto.randomUUID(),
      type: "daily" as const,
      title: "Track Multiple Expenses",
      description: "Log at least 3 expenses today",
      target: 3,
      current: 0,
      completed: false,
      points: 20,
    },
    {
      id: crypto.randomUUID(),
      type: "daily" as const,
      title: "Add Income Source",
      description: "Record at least one income entry today",
      target: 1,
      current: 0,
      completed: false,
      points: 15,
    },
    {
      id: crypto.randomUUID(),
      type: "weekly" as const,
      title: "Stay Within Budget",
      description: "Keep expenses under 80% of weekly budget",
      target: 80,
      current: 0,
      completed: false,
      points: 50,
    },
    {
      id: crypto.randomUUID(),
      type: "weekly" as const,
      title: "Log Daily This Week",
      description: "Log expenses for at least 5 days this week",
      target: 5,
      current: 0,
      completed: false,
      points: 40,
    },
    {
      id: crypto.randomUUID(),
      type: "weekly" as const,
      title: "Review Your Budgets",
      description: "Create or update at least one budget this week",
      target: 1,
      current: 0,
      completed: false,
      points: 30,
    },
    {
      id: crypto.randomUUID(),
      type: "monthly" as const,
      title: "Consistent Logging",
      description: "Log expenses for 25 out of 30 days",
      target: 25,
      current: 0,
      completed: false,
      points: 100,
    },
    {
      id: crypto.randomUUID(),
      type: "monthly" as const,
      title: "Budget Master",
      description: "Stay within all budgets for the entire month",
      target: 1,
      current: 0,
      completed: false,
      points: 150,
    },
    {
      id: crypto.randomUUID(),
      type: "monthly" as const,
      title: "Savings Goal",
      description: "Save at least 20% of your monthly income",
      target: 20,
      current: 0,
      completed: false,
      points: 120,
    },
  ]

  storage.setObjectives(objectives)
}
