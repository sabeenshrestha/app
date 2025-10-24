import { PrismaClient } from '@prisma/client'

// Debug: Log database connection details
console.log('🔍 DATABASE DEBUG INFO:')
console.log('DATABASE_URL:', process.env.DATABASE_URL)
console.log('NODE_ENV:', process.env.NODE_ENV)
console.log('All environment variables containing "DATABASE":', 
  Object.keys(process.env)
    .filter(key => key.includes('DATABASE'))
    .reduce((obj, key) => {
      obj[key] = process.env[key]
      return obj
    }, {} as Record<string, string | undefined>)
)

const globalForPrisma = global as unknown as { prisma?: PrismaClient }

// Create Prisma client with debug logging
export const prisma = globalForPrisma.prisma || new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
})

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
