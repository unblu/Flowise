import { authGet } from '../../helpers/auth'

/**
 * E2E tests for the Components Credentials API.
 *
 * These tests verify that the /api/v1/components-credentials endpoint
 * returns all available credential types with proper icon data.
 *
 * Issue #43: Credentials without icons should return a default fallback icon.
 */
describe('Components Credentials API', () => {
    const route = '/api/v1/components-credentials'

    describe(`GET ${route}`, () => {
        it('should return all available credential types', async () => {
            const response = await authGet(route)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBeGreaterThan(0)
        })

        it('should return credentials with required properties', async () => {
            const response = await authGet(route)

            expect(response.status).toBe(200)

            for (const credential of response.body) {
                expect(credential).toHaveProperty('name')
                expect(credential).toHaveProperty('label')
                expect(credential).toHaveProperty('icon')
            }
        })

        it('should return credentials where ALL icons are non-empty (Issue #43)', async () => {
            const response = await authGet(route)

            expect(response.status).toBe(200)

            const credentialsWithEmptyIcon = response.body.filter(
                (cred: { name: string; icon: string }) => !cred.icon || cred.icon === ''
            )

            // Issue #43: All credentials should have a fallback icon, never empty
            if (credentialsWithEmptyIcon.length > 0) {
                console.log(
                    'Credentials with empty icons:',
                    credentialsWithEmptyIcon.map((c: { name: string }) => c.name)
                )
            }

            expect(credentialsWithEmptyIcon).toEqual([])
        })

        it('should return credentials where ALL icons are Base64 data URLs', async () => {
            const response = await authGet(route)

            expect(response.status).toBe(200)

            for (const credential of response.body) {
                // Icon should be a data URL (Base64 encoded)
                expect(credential.icon.startsWith('data:image/')).toBe(true)

                // Should NOT be a file path
                expect(credential.icon.endsWith('.svg')).toBe(false)
                expect(credential.icon.endsWith('.png')).toBe(false)
                expect(credential.icon.endsWith('.jpg')).toBe(false)
            }
        })

        it('should return credentials with valid image format (SVG, PNG, or JPEG)', async () => {
            const response = await authGet(route)

            expect(response.status).toBe(200)

            for (const credential of response.body) {
                const isValidFormat =
                    credential.icon.startsWith('data:image/svg+xml;base64,') ||
                    credential.icon.startsWith('data:image/png;base64,') ||
                    credential.icon.startsWith('data:image/jpeg;base64,')

                if (!isValidFormat) {
                    console.log(`Invalid icon format for credential: ${credential.name}`)
                    console.log(`Icon starts with: ${credential.icon.substring(0, 50)}...`)
                }

                expect(isValidFormat).toBe(true)
            }
        })

        it('should return credentials sorted alphabetically by label', async () => {
            const response = await authGet(route)

            expect(response.status).toBe(200)
            expect(response.body.length).toBeGreaterThan(1)

            // Extract labels and verify they are in alphabetical order
            const labels = response.body.map((cred: { label: string; name: string }) =>
                (cred.label || cred.name).toLowerCase()
            )

            const sortedLabels = [...labels].sort((a, b) => a.localeCompare(b))

            // Check if the original array matches the sorted array
            expect(labels).toEqual(sortedLabels)
        })
    })

    describe(`GET ${route}/:name`, () => {
        let validCredentialName: string

        beforeAll(async () => {
            // Get a valid credential name for subsequent tests
            const response = await authGet(route)
            if (response.status === 200 && response.body.length > 0) {
                validCredentialName = response.body[0].name
            }
        })

        it('should return a specific credential by name', async () => {
            expect(validCredentialName).toBeDefined()

            const response = await authGet(`${route}/${validCredentialName}`)

            expect(response.status).toBe(200)
            expect(response.body).toHaveProperty('name', validCredentialName)
            expect(response.body).toHaveProperty('icon')
        })

        it('should return credential with Base64 icon', async () => {
            expect(validCredentialName).toBeDefined()

            const response = await authGet(`${route}/${validCredentialName}`)

            expect(response.status).toBe(200)
            expect(response.body.icon.startsWith('data:image/')).toBe(true)
        })

        it('should return 500 for non-existent credential', async () => {
            const response = await authGet(`${route}/nonExistentCredentialName12345`)

            // The API returns 500 for not found (based on existing patterns)
            expect(response.status).toBe(500)
        })
    })
})
