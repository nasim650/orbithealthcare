import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Generate a URL-friendly slug from a string
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/&/g, '-and-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '')
}

/**
 * Generate a unique order number like OH-YYYYMMDD-NNNNN
 * Uses timestamp + random to avoid collisions under concurrent load
 */
export function generateOrderNumber(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const random = Math.floor(Math.random() * 100000).toString().padStart(5, '0')
  return `OH-${year}${month}${day}-${random}`
}

/**
 * Parse pagination params from request URL
 */
export function getPaginationParams(url: URL) {
  const pageRaw = parseInt(url.searchParams.get('page') || '1', 10)
  const limitRaw = parseInt(url.searchParams.get('limit') || '10', 10)
  // Non-numeric input yields NaN — fall back to defaults instead of
  // propagating NaN into Prisma (skip: NaN -> 500).
  const page = Number.isFinite(pageRaw) ? Math.max(1, pageRaw) : 1
  const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, limitRaw)) : 10
  const skip = (page - 1) * limit
  return { page, limit, skip }
}

/**
 * Create a paginated response
 */
export function paginatedResponse<T>(data: T[], total: number, page: number, limit: number) {
  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

/**
 * Check if a user has admin role
 */
export function isAdmin(role?: string | null): boolean {
  return role === 'admin' || role === 'manager'
}

/**
 * Get user (id + role) from JWT token in Authorization header
 * Looks up user from DB to get current role
 */
export async function getUserFromRequest(request: Request): Promise<{ userId: string; role: string } | null> {
  const authHeader = request.headers.get('Authorization')
  const cookieHeader = request.headers.get('cookie') || ''
  const cookieToken = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('auth_token='))
    ?.split('=')
    .slice(1)
    .join('=')
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : cookieToken
  if (!token) return null

  const { verifyToken } = await import('@/lib/auth')
  const payload = await verifyToken(token)
  if (!payload?.userId) return null

  // Look up user from DB to get current role
  const { db } = await import('@/lib/db')
  const user = await db.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, role: true, sessionVersion: true, isActive: true }
  })

  // Deactivated (banned) users fail authentication immediately — without
  // this check a ban only took effect after the 7-day JWT expired.
  if (!user || user.sessionVersion !== payload.sessionVersion || !user.isActive) return null
  return { userId: user.id, role: user.role }
}

/**
 * Get user ID from request - wrapper around getUserFromRequest
 */
export async function getUserIdFromRequest(request: Request): Promise<string | null> {
  const user = await getUserFromRequest(request)
  return user?.userId || null
}

/**
 * Get user role from request - wrapper around getUserFromRequest
 */
export async function getUserRoleFromRequest(request: Request): Promise<string | null> {
  const user = await getUserFromRequest(request)
  return user?.role || null
}

/**
 * Parse a JSON string safely
 */
export function safeJsonParse<T>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback
  try {
    return JSON.parse(str) as T
  } catch {
    return fallback
  }
}

/**
 * Safely parse any input value to a finite number, returning fallback if NaN/null/undefined.
 */
export function safeNum(value: unknown, fallback: number = 0): number {
  if (value === null || value === undefined || value === '') return fallback
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

/**
 * Format any currency value into a Bangladeshi Taka string (e.g. "৳1,200").
 * Guaranteed to NEVER render "৳NaN", "undefined", or "null".
 */
export function formatPrice(value: unknown, fallback: number = 0): string {
  const num = safeNum(value, fallback)
  return `৳${Math.max(0, Math.round(num)).toLocaleString('en-US')}`
}
