import sharp from 'sharp'

export const SIZES = { thumb: 256, sm: 720, md: 1280, lg: 2048 } as const

export async function makeVariants(raw: Buffer) {
  const img = sharp(raw).rotate() // auto-orient
  const meta = await img.metadata()
  const { width = 0, height = 0 } = meta

  const entries = await Promise.all(
    Object.entries(SIZES).map(async ([label, side]) => {
      const buf = await img.clone().resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()
      return [label, buf] as const
    })
  )

  const original = await img.clone().jpeg({ quality: 90 }).toBuffer()
  return { variants: Object.fromEntries(entries) as Record<keyof typeof SIZES, Buffer>, original, width, height }
}
