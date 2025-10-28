import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { makeVariants } from '@/lib/images'
import { parseExif } from '@/lib/exif'
import { putObject, s3PublicUrl, deleteObject } from '@/lib/s3'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

function key(base: string, suffix: string) { return `${base}.${suffix}.jpg` }

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const tag = searchParams.get('tag') ?? undefined
  const albumId = searchParams.get('album_id') ? Number(searchParams.get('album_id')) : undefined
  const limit = Number(searchParams.get('limit')) || 200
  const offset = Number(searchParams.get('offset')) || 0

  const where: any = {}
  if (tag) where.tags = { some: { tag: { name: { equals: tag } } } }
  if (albumId) where.albums = { some: { albumId } }

  const rows = await prisma.photo.findMany({ 
    where, 
    orderBy: { createdAt: 'desc' }, 
    take: limit,
    skip: offset,
    include: { tags: { include: { tag: true } }, albums: { include: { album: true } } } 
  })
  return NextResponse.json(rows.map(p => ({
    id: p.id,
    type: 'photo',
    urls: {
      thumb: s3PublicUrl(p.keyThumb) || `/api/photos/url?key=${encodeURIComponent(p.keyThumb)}`,
      sm:    s3PublicUrl(p.keySm)    || `/api/photos/url?key=${encodeURIComponent(p.keySm)}`,
      md:    s3PublicUrl(p.keyMd)    || `/api/photos/url?key=${encodeURIComponent(p.keyMd)}`,
      lg:    s3PublicUrl(p.keyLg)    || `/api/photos/url?key=${encodeURIComponent(p.keyLg)}`,
      original: s3PublicUrl(p.keyOriginal) || `/api/photos/url?key=${encodeURIComponent(p.keyOriginal)}`
    },
    width: p.width, height: p.height, lat: p.lat, lng: p.lng, taken_at: p.takenAt,
    createdAt: p.createdAt,
    tags: p.tags.map(t => ({ id: t.tagId, name: t.tag.name })),
    albums: p.albums.map(a => ({ id: a.albumId, title: a.album.title, description: a.album.description }))
  })))
}

export async function POST(req: NextRequest) {
  const form = await req.formData()
  const files = form.getAll('files') as File[]
  const tagNamesCsv = (form.get('tag_names') as string | null) || ''
  const albumTitle = (form.get('album_title') as string | null) || undefined

  const tagNames = tagNamesCsv.split(',').map(s => s.trim()).filter(Boolean)
  const tagModels = await Promise.all(tagNames.map(async name => await prisma.tag.upsert({ where: { name }, create: { name }, update: {} })))

  let album = undefined as undefined | { id: number, title: string }
  if (albumTitle) {
    const a = await prisma.album.upsert({ where: { title: albumTitle }, create: { title: albumTitle }, update: {} })
    album = { id: a.id, title: a.title }
  }

  const created: any[] = []

  for (const f of files) {
    const arrayBuffer = await f.arrayBuffer()
    const raw = Buffer.from(arrayBuffer)
    const { variants, original, width, height } = await makeVariants(raw)
    const { lat, lng, takenAt } = await parseExif(original)

    const base = `photos/${album?.title || 'ungrouped'}/${Date.now()}-${f.name.replace(/\s+/g,'_')}`
    const keys = {
      original: base.replace(/\.(jpe?g|png|webp)$/i, '') + '-orig.jpg',
      thumb: key(base, 'thumb'), sm: key(base, 'sm'), md: key(base, 'md'), lg: key(base, 'lg')
    }

    await Promise.all([
      putObject(keys.original, original, 'image/jpeg'),
      putObject(keys.thumb, variants.thumb, 'image/jpeg'),
      putObject(keys.sm, variants.sm, 'image/jpeg'),
      putObject(keys.md, variants.md, 'image/jpeg'),
      putObject(keys.lg, variants.lg, 'image/jpeg')
    ])

    const p = await prisma.photo.create({ data: {
      keyOriginal: keys.original, keyThumb: keys.thumb, keySm: keys.sm, keyMd: keys.md, keyLg: keys.lg,
      width, height, lat, lng, takenAt,
      tags: { create: tagModels.map(t => ({ tagId: t.id })) },
      albums: album ? { create: [{ albumId: album.id }] } : undefined,
    } })

    created.push(p)
  }

  return NextResponse.json({ ok: true, created: created.map(c => c.id) })
}

export async function DELETE(req: NextRequest) {
  try {
    const ids: number[] = await req.json()
    
    // Get the photo records before deleting to retrieve S3 keys
    const photos = await prisma.photo.findMany({
      where: { id: { in: ids } },
      select: { 
        id: true,
        keyOriginal: true, 
        keyThumb: true, 
        keySm: true, 
        keyMd: true, 
        keyLg: true 
      }
    })
    
    // Delete from database first
    await prisma.photo.deleteMany({ where: { id: { in: ids } } })
    
    // Delete from S3
    const deletePromises: Promise<void>[] = []
    for (const photo of photos) {
      deletePromises.push(
        deleteObject(photo.keyOriginal),
        deleteObject(photo.keyThumb),
        deleteObject(photo.keySm),
        deleteObject(photo.keyMd),
        deleteObject(photo.keyLg)
      )
    }
    
    // Execute all S3 deletions in parallel
    await Promise.allSettled(deletePromises) // Use allSettled to continue even if some deletions fail
    
    return NextResponse.json({ deleted: ids, s3FilesDeleted: photos.length * 5 })
  } catch (error) {
    console.error('Photo DELETE error:', error)
    return NextResponse.json(
      { error: 'Failed to delete photos', details: error instanceof Error ? error.message : 'Unknown error' }, 
      { status: 500 }
    )
  }
}
