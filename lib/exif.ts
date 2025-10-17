import exifr from 'exifr'

export async function parseExif(jpeg: Buffer): Promise<{lat?: number, lng?: number, takenAt?: Date}> {
  try {
    const gps = await exifr.gps(jpeg)
    const dt = await exifr.parse(jpeg, ['DateTimeOriginal']) as any
    const takenAt = dt?.DateTimeOriginal || undefined
    const lat = gps?.latitude
    const lng = gps?.longitude
    return { lat, lng, takenAt }
  } catch (e) {
    return {}
  }
}
