#!/usr/bin/env tsx
import 'dotenv/config'
import { prisma } from '../lib/db'
import bcrypt from 'bcryptjs'

async function main() {
  const [, , usernameArg, passwordArg] = process.argv

  if (!usernameArg || !passwordArg) {
    console.error('Usage: tsx scripts/create-user.ts <username> <password>')
    process.exit(1)
  }

  const username = usernameArg.trim()
  const passwordPlain = passwordArg

  const passwordHash = await bcrypt.hash(passwordPlain, 10)

  const user = await prisma.user.upsert({
    where: { username },
    update: { passwordHash },
    create: { username, passwordHash },
  })

  // Output credentials to console
  console.log('\nUser created/updated successfully:')
  console.log(`  username: ${user.username}`)
  console.log(`  password: ${passwordPlain}`)
  console.log('\nStore this password securely. You can re-run this script to rotate it.')
}

main()
  .catch((e) => {
    console.error('Failed to create user:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
