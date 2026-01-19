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

/**
 * Default credential icon (key icon) as Base64 data URL.
 * This is the same icon used in the UI (packages/ui/src/assets/images/key.svg).
 * Used as fallback for credentials that don't have their own icon.
 */
export const DEFAULT_CREDENTIAL_ICON_BASE64 =
    'data:image/svg+xml;base64,PHN2ZyAgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiAgd2lkdGg9IjI0IiAgaGVpZ2h0PSIyNCIgIHZpZXdCb3g9IjAgMCAyNCAyNCIgIGZpbGw9ImN1cnJlbnRDb2xvciIgIGNsYXNzPSJpY29uIGljb24tdGFibGVyIGljb25zLXRhYmxlci1maWxsZWQgaWNvbi10YWJsZXIta2V5Ij48cGF0aCBzdHJva2U9Im5vbmUiIGQ9Ik0wIDBoMjR2MjRIMHoiIGZpbGw9Im5vbmUiLz48cGF0aCBkPSJNMTQuNTIgMmMxLjAyOSAwIDIuMDE1IC40MDkgMi43NDIgMS4xMzZsMy42MDIgMy42MDJhMy44NzcgMy44NzcgMCAwIDEgMCA1LjQ4M2wtMi42NDMgMi42NDNhMy44OCAzLjg4IDAgMCAxIC00Ljk0MSAuNDUybC0uMTA1IC0uMDc4bC01Ljg4MiA1Ljg4M2EzIDMgMCAwIDEgLTEuNjggLjg0M2wtLjIyIC4wMjdsLS4yMjEgLjAwOWgtMS4xNzJjLTEuMDE0IDAgLTEuODY3IC0uNzU5IC0xLjk5MSAtMS44MjNsLS4wMDkgLS4xNzd2LTEuMTcyYzAgLS43MDQgLjI0OCAtMS4zODYgLjczIC0xLjk2bC4xNDkgLS4xNjFsLjQxNCAtLjQxNGExIDEgMCAwIDEgLjcwNyAtLjI5M2gxdi0xYTEgMSAwIDAgMSAuODgzIC0uOTkzbC4xMTcgLS4wMDdoMXYtMWExIDEgMCAwIDEgLjIwNiAtLjYwOGwuMDg3IC0uMWwxLjQ2OCAtMS40NjlsLS4wNzYgLS4xMDNhMy45IDMuOSAwIDAgMSAtLjY3OCAtMS45NjNsLS4wMDcgLS4yMzZjMCAtMS4wMjkgLjQwOSAtMi4wMTUgMS4xMzYgLTIuNzQybDIuNjQzIC0yLjY0M2EzLjg4IDMuODggMCAwIDEgMi43NDEgLTEuMTM2bS40OTUgNWgtLjAyYTIgMiAwIDEgMCAwIDRoLjAyYTIgMiAwIDEgMCAwIC00IiAvPjwvc3ZnPg=='
