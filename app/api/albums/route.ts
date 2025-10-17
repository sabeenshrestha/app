import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

export async function GET() {
  const rows = await prisma.album.findMany({ orderBy: { createdAt: 'desc' } })
  return NextResponse.json(rows)
}

export async function POST(req: NextRequest) {
  const { title, description } = Object.fromEntries(new URL(req.url).searchParams) as any
  const a = await prisma.album.create({ data: { title, description } })
  return NextResponse.json(a)
}

export async function PUT(req: NextRequest) {
  const { albumId, photoIds } = await req.json() as { albumId: number, photoIds: number[] }
  await prisma.albumPhoto.createMany({ data: photoIds.map(id => ({ albumId, photoId: id })), skipDuplicates: true })
  return NextResponse.json({ ok: true })
}
