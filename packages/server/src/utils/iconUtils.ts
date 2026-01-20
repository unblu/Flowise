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
    'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMSIgaGVpZ2h0PSIyMSIgdmlld0JveD0iMCAwIDIxIDIxIiBmaWxsPSJub25lIj4KPHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiBjbGlwLXJ1bGU9ImV2ZW5vZGQiIGQ9Ik0zLjc2MTk1IDEwLjMwMDNDNS4wNzQwMSA4Ljk4ODIgNi45MzM4NiA4LjU1Nzc4IDguNjA1MzIgOS4wMDlMMTMuODU0IDMuNzYxNTZDMTMuOTYxNCAzLjY1NDE2IDE0LjExMTggMy42MDE0IDE0LjI2MjcgMy42MTgxN0wxNi44MDgzIDMuOTAxMDJDMTcuMDQwNyAzLjkyNjg0IDE3LjIyNDIgNC4xMTAzMiAxNy4yNSA0LjM0Mjc0TDE3LjUzMjkgNi44ODgzM0MxNy41NDk3IDcuMDM5MjkgMTcuNDk2OSA3LjE4OTY5IDE3LjM4OTUgNy4yOTcxTDE2LjUzOTcgOC4xNDU3MkMxNi40MDU4IDguMjc5NDUgMTYuMjA3OSA4LjMyNjEyIDE2LjAyODQgOC4yNjYzTDE1LjczNDkgOC4xNjg1MUMxNS42MDM5IDguMTI0OTQgMTUuNDYyMyA4LjE5NTg0IDE1LjQxODggOC4zMjY4NkMxNS40MDE3IDguMzc4MDcgMTUuNDAxNyA4LjQzMzQxIDE1LjQxODggOC40ODQ2MUwxNS41MTY0IDguNzc4OTFDMTUuNTc1OSA4Ljk1ODQxIDE1LjUyOSA5LjE1NjEyIDE1LjM5NTMgOS4yODk4NEwxNC43NzIgOS45MTMxOUMxNC42MzgxIDEwLjA0NzEgMTQuNDQgMTAuMDkzOSAxNC4yNjA0IDEwLjAzNEwxMy45NjcxIDkuOTM2MjdDMTMuODM2MSA5Ljg5MjcxIDEzLjY5NDYgOS45NjM2MSAxMy42NTEgMTAuMDk0NkMxMy42MzQgMTAuMTQ1OCAxMy42MzQgMTAuMjAxMiAxMy42NTEgMTAuMjUyNEwxMy43NDkgMTAuNTQ3M0MxMy44MDg3IDEwLjcyNjggMTMuNzYyIDEwLjkyNDcgMTMuNjI4MiAxMS4wNTg1TDEyLjEzMTcgMTIuNTU1OUMxMi41NzA3IDE0LjIyMDEgMTIuMTM3OCAxNi4wNjY2IDEwLjgzMyAxNy4zNzEzQzguODgwNCAxOS4zMjQgNS43MTQ1NyAxOS4zMjQgMy43NjE5NSAxNy4zNzEzQzEuODA5MzMgMTUuNDE4NyAxLjgwOTMzIDEyLjI1MjkgMy43NjE5NSAxMC4zMDAzWk00LjgyMjYxIDExLjM2MDlDMy40NTU3OCAxMi43Mjc4IDMuNDU1NzggMTQuOTQzOCA0LjgyMjYxIDE2LjMxMDdDNi4xODk0NSAxNy42Nzc1IDguNDA1NTIgMTcuNjc3NSA5Ljc3MjM2IDE2LjMxMDdDMTAuNjY0IDE1LjQxOSAxMC45OTc0IDE0LjEzNjYgMTAuNjgxMyAxMi45Mzg0TDEwLjQ2MTUgMTIuMTA1MUwxMi4xNTM5IDEwLjQxMDZMMTIuMTQwMSAxMC4yNTM0QzEyLjEzMjggMTAuMDkzNyAxMi4xNDc0IDkuOTMzMjUgMTIuMTgzOCA5Ljc3NjU5TDEyLjIyNzYgOS42MjEzN0MxMi40Njg0IDguODk3MzIgMTMuMTM2NSA4LjQzNTU3IDEzLjg1ODkgOC40MjM0M0wxMy45MDc1IDguNDI1MDJMMTMuOTA3OCA4LjMyNTg1QzEzLjkxMjcgOC4yMTkzOSAxMy45MjczIDguMTEzMjYgMTMuOTUxNiA4LjAwODgyTDEzLjk5NTQgNy44NTM2QzE0LjI1MjIgNy4wODEyOCAxNC45OTUzIDYuNjA3NCAxNS43NzE4IDYuNjU5MjlMMTUuODkxNyA2LjY3MjgxTDE1Ljk4NzggNi41NzY2NEwxNS44NDY0IDUuMzAzODVMMTQuNTczNiA1LjE2MjQzTDkuMDUyMTggMTAuNjgzM0w4LjIxNDM5IDEwLjQ1NzJDNy4wMTEyNyAxMC4xMzI0IDUuNzE5MzQgMTAuNDY0MiA0LjgyMjYxIDExLjM2MDlaTTUuODgzMjcgMTMuODM1OEM2LjI3MzggMTMuNDQ1MyA2LjkwNjk2IDEzLjQ0NTMgNy4yOTc0OSAxMy44MzU4QzcuNjg4MDEgMTQuMjI2MyA3LjY4ODAxIDE0Ljg1OTUgNy4yOTc0OSAxNS4yNUM2LjkwNjk2IDE1LjY0MDUgNi4yNzM4IDE1LjY0MDUgNS44ODMyNyAxNS4yNUM1LjQ5Mjc1IDE0Ljg1OTUgNS40OTI3NSAxNC4yMjYzIDUuODgzMjcgMTMuODM1OFoiIGZpbGw9IiM1QzVGNkEiLz4KPC9zdmc+Cg=='
