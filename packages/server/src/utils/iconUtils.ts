import { promises as fs } from 'fs'
import path from 'path'
import logger from './logger'

const MIME_TYPES: Record<string, string> = {
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg'
}

/**
 * Converts an icon file to a Base64 data URL
 * @param iconPath - Absolute path to the icon file
 * @returns Base64 data URL string (e.g., 'data:image/svg+xml;base64,...') or empty string if conversion fails
 */
export async function convertIconToBase64(iconPath: string): Promise<string> {
    if (!iconPath) return ''

    try {
        const ext = path.extname(iconPath).toLowerCase()
        const mimeType = MIME_TYPES[ext]

        if (!mimeType) return ''

        const fileBuffer = await fs.readFile(iconPath)
        const base64Data = fileBuffer.toString('base64')

        return `data:${mimeType};base64,${base64Data}`
    } catch (error) {
        logger.warn(`Failed to convert icon to Base64: ${iconPath}`)
        return ''
    }
}
