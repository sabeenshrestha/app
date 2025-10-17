import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const { name } = await req.json()
    
    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: 'Tag name is required' }, 
        { status: 400 }
      )
    }

    // Check if tag already exists
    const existingTag = await prisma.tag.findUnique({
      where: { name: name.trim() }
    })

    if (existingTag) {
      return NextResponse.json(
        { error: 'Tag already exists' }, 
        { status: 409 }
      )
    }

    // Create new tag
    const tag = await prisma.tag.create({
      data: { name: name.trim() }
    })

    return NextResponse.json({ 
      success: true, 
      tag,
      message: 'Tag created successfully'
    })
  } catch (error) {
    console.error('Tag creation error:', error)
    return NextResponse.json(
      { error: 'Failed to create tag', details: error instanceof Error ? error.message : 'Unknown error' }, 
      { status: 500 }
    )
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { oldName, newName } = await req.json()
    
    if (!oldName || !newName || !oldName.trim() || !newName.trim()) {
      return NextResponse.json(
        { error: 'Both old and new tag names are required' }, 
        { status: 400 }
      )
    }

    // Check if old tag exists
    const existingTag = await prisma.tag.findUnique({
      where: { name: oldName.trim() }
    })

    if (!existingTag) {
      return NextResponse.json(
        { error: 'Tag not found' }, 
        { status: 404 }
      )
    }

    // Check if new name already exists
    const conflictingTag = await prisma.tag.findUnique({
      where: { name: newName.trim() }
    })

    if (conflictingTag && conflictingTag.id !== existingTag.id) {
      return NextResponse.json(
        { error: 'A tag with this name already exists' }, 
        { status: 409 }
      )
    }

    // Update tag name
    const updatedTag = await prisma.tag.update({
      where: { id: existingTag.id },
      data: { name: newName.trim() }
    })

    return NextResponse.json({ 
      success: true, 
      tag: updatedTag,
      message: 'Tag renamed successfully'
    })
  } catch (error) {
    console.error('Tag rename error:', error)
    return NextResponse.json(
      { error: 'Failed to rename tag', details: error instanceof Error ? error.message : 'Unknown error' }, 
      { status: 500 }
    )
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { name } = await req.json()
    
    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: 'Tag name is required' }, 
        { status: 400 }
      )
    }

    // Find the tag
    const tag = await prisma.tag.findUnique({
      where: { name: name.trim() },
      include: {
        _count: {
          select: {
            photos: true,
            videos: true
          }
        }
      }
    })

    if (!tag) {
      return NextResponse.json(
        { error: 'Tag not found' }, 
        { status: 404 }
      )
    }

    // Check if tag is in use
    const totalUsage = tag._count.photos + tag._count.videos
    if (totalUsage > 0) {
      return NextResponse.json(
        { error: `Cannot delete tag "${name}". It is used by ${totalUsage} media items. Remove from all media first.` }, 
        { status: 409 }
      )
    }

    // Delete the tag
    await prisma.tag.delete({
      where: { id: tag.id }
    })

    return NextResponse.json({ 
      success: true, 
      message: 'Tag deleted successfully'
    })
  } catch (error) {
    console.error('Tag deletion error:', error)
    return NextResponse.json(
      { error: 'Failed to delete tag', details: error instanceof Error ? error.message : 'Unknown error' }, 
      { status: 500 }
    )
  }
}