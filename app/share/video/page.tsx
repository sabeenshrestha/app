import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { s3PublicUrl } from '../../../lib/s3'

// This page wraps a video URL to improve social sharing (Facebook expects HTML with OG tags).
// Query param: src (encoded direct video URL)
// Optional: id (video database id) for richer metadata when available.

interface ShareVideoPageProps {
  searchParams?: { [key: string]: string | string[] | undefined }
}

export async function generateMetadata({ searchParams }: ShareVideoPageProps): Promise<Metadata> {
  const rawSrc = typeof searchParams?.src === 'string' ? searchParams.src : ''
  const decodedSrc = rawSrc ? decodeURIComponent(rawSrc) : ''
  const idParam = typeof searchParams?.id === 'string' ? searchParams.id : undefined
  let title = 'Shared Video'
  let thumb: string | undefined
  let description = 'Video shared from the gallery'

  if (idParam) {
    try {
      // We avoid using Prisma types here to keep this page lightweight; if needed, we can expand.
      const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || ''}/api/videos?id=${idParam}`, { cache: 'no-store' })
      if (res.ok) {
        const arr = await res.json()
        const video = Array.isArray(arr) ? arr.find((v: any) => v.id === Number(idParam)) : undefined
        if (video) {
          title = video.filename || video.keyOriginal || title
          thumb = video.urls?.thumb || s3PublicUrl(video.keyThumb || '') || undefined
          description = `Watch ${video.filename || 'this video'}`
        }
      }
    } catch {
      // ignore
    }
  }

  const images = thumb ? [{ url: thumb }] : []

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'video.other',
      videos: decodedSrc ? [{ url: decodedSrc }] : [],
      images,
    },
    twitter: {
      card: 'player',
      title,
      description,
    }
  }
}

export default async function ShareVideoPage({ searchParams }: ShareVideoPageProps) {
  const rawSrc = typeof searchParams?.src === 'string' ? searchParams.src : ''
  const decodedSrc = rawSrc ? decodeURIComponent(rawSrc) : ''

  if (!decodedSrc) {
    notFound()
  }

  return (
    <main style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',minHeight:'60vh',padding:'24px',textAlign:'center'}}>
      <h1 style={{fontSize:'1.25rem',marginBottom:'1rem'}}>Video</h1>
      <p style={{marginBottom:'1.5rem',color:'#555'}}>If the preview does not load, click the direct link below.</p>
      <video
        src={decodedSrc}
        style={{maxWidth:'100%',height:'auto'}}
        controls
        playsInline
        preload="metadata"
      />
      <a
        href={decodedSrc}
        style={{marginTop:'1.25rem',color:'#2563eb',textDecoration:'underline',wordBreak:'break-all'}}
        rel="noopener noreferrer"
      >
        Open original video
      </a>
    </main>
  )
}
