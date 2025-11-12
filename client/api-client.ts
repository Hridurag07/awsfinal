/**
 * API Client for Frontend
 * Replaces localStorage with API calls
 * Handles authentication tokens and error management
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api"

interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE"
  body?: any
}

/**
 * Make authenticated API call
 * Automatically includes JWT token in Authorization header
 */
async function apiCall(endpoint: string, options: ApiOptions = {}) {
  const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null

  const headers: any = {
    "Content-Type": "application/json",
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  if (!response.ok) {
    if (response.status === 401) {
      // Redirect to login on auth failure
      localStorage.removeItem("auth_token")
      window.location.href = "/"
    }
    const error = await response.json()
    throw new Error(error.error || "API request failed")
  }

  if (response.status === 204) {
    return null // No content
  }

  return response.json()
}

// Auth API
export const authApi = {
  signup: (email: string, password: string, name: string, theme: string) =>
    apiCall("/auth/signup", {
      method: "POST",
      body: { email, password, name, theme },
    }),
  login: (email: string, password: string) =>
    apiCall("/auth/login", {
      method: "POST",
      body: { email, password },
    }),
}

// Expenses API
export const expensesApi = {
  getAll: (startDate?: string, endDate?: string, category?: string) => {
    const params = new URLSearchParams()
    if (startDate) params.append("startDate", startDate)
    if (endDate) params.append("endDate", endDate)
    if (category) params.append("category", category)
    return apiCall(`/expenses?${params.toString()}`)
  },
  create: (data: any) => apiCall("/expenses", { method: "POST", body: data }),
  update: (id: string, data: any) => apiCall(`/expenses/${id}`, { method: "PUT", body: data }),
  delete: (id: string) => apiCall(`/expenses/${id}`, { method: "DELETE" }),
}

// Similar API wrappers for other resources...
export const budgetsApi = {
  getAll: () => apiCall("/budgets"),
  create: (data: any) => apiCall("/budgets", { method: "POST", body: data }),
  delete: (id: string) => apiCall(`/budgets/${id}`, { method: "DELETE" }),
}

export const progressApi = {
  get: () => apiCall("/progress"),
  update: (data: any) => apiCall("/progress", { method: "PUT", body: data }),
}
