import type { Expense, Budget, Objective, UserProgress, User, Income, SpendingLimit } from "./types"

/**
 * Storage keys for localStorage
 * Each data type is stored separately for modularity
 */
const STORAGE_KEYS = {
  USER: "expense_tracker_user",
  EXPENSES: "expense_tracker_expenses",
  BUDGETS: "expense_tracker_budgets",
  OBJECTIVES: "expense_tracker_objectives",
  PROGRESS: "expense_tracker_progress",
  INCOME: "expense_tracker_income",
  ADMIN_SESSION: "expense_tracker_admin_session",
  SPENDING_LIMITS: "expense_tracker_spending_limits",
  PASSWORD: "expense_tracker_password",
}

/**
 * Storage management module
 * Provides localStorage wrapper methods for all data types
 * Handles SSR safety by checking for window availability
 */
export const storage = {
  // User data management
  getUser: (): User | null => {
    if (typeof window === "undefined") return null
    const data = localStorage.getItem(STORAGE_KEYS.USER)
    return data ? JSON.parse(data) : null
  },

  setUser: (user: User) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user))
  },

  // Expense data management
  getExpenses: (): Expense[] => {
    if (typeof window === "undefined") return []
    const data = localStorage.getItem(STORAGE_KEYS.EXPENSES)
    return data ? JSON.parse(data) : []
  },

  setExpenses: (expenses: Expense[]) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses))
  },

  // Budget data management
  getBudgets: (): Budget[] => {
    if (typeof window === "undefined") return []
    const data = localStorage.getItem(STORAGE_KEYS.BUDGETS)
    return data ? JSON.parse(data) : []
  },

  setBudgets: (budgets: Budget[]) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets))
  },

  // Objective data management
  getObjectives: (): Objective[] => {
    if (typeof window === "undefined") return []
    const data = localStorage.getItem(STORAGE_KEYS.OBJECTIVES)
    return data ? JSON.parse(data) : []
  },

  setObjectives: (objectives: Objective[]) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.OBJECTIVES, JSON.stringify(objectives))
  },

  // User progress and gamification data management
  getProgress: (): UserProgress | null => {
    if (typeof window === "undefined") return null
    const data = localStorage.getItem(STORAGE_KEYS.PROGRESS)
    return data ? JSON.parse(data) : null
  },

  setProgress: (progress: UserProgress) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress))
  },

  // Income data management
  getIncome: (): Income[] => {
    if (typeof window === "undefined") return []
    const data = localStorage.getItem(STORAGE_KEYS.INCOME)
    return data ? JSON.parse(data) : []
  },

  setIncome: (income: Income[]) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.INCOME, JSON.stringify(income))
  },

  // Spending limits management
  getSpendingLimits: (): SpendingLimit[] => {
    if (typeof window === "undefined") return []
    const data = localStorage.getItem(STORAGE_KEYS.SPENDING_LIMITS)
    return data ? JSON.parse(data) : []
  },

  setSpendingLimits: (limits: SpendingLimit[]) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.SPENDING_LIMITS, JSON.stringify(limits))
  },

  // Authentication password management
  getPassword: (): string | null => {
    if (typeof window === "undefined") return null
    return localStorage.getItem(STORAGE_KEYS.PASSWORD)
  },

  setPassword: (password: string) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.PASSWORD, password)
  },

  // Admin session management
  getAdminSession: (): boolean => {
    if (typeof window === "undefined") return false
    const data = localStorage.getItem(STORAGE_KEYS.ADMIN_SESSION)
    return data === "true"
  },

  setAdminSession: (isAdmin: boolean) => {
    if (typeof window === "undefined") return
    localStorage.setItem(STORAGE_KEYS.ADMIN_SESSION, isAdmin.toString())
  },

  // Clear all user data on logout
  clearAll: () => {
    if (typeof window === "undefined") return
    Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key))
  },
}
