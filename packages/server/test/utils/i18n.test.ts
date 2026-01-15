import i18next from 'i18next'
import path from 'path'
import fs from 'fs'

export function i18nTest() {
    describe('i18n', () => {
        describe('Translation files', () => {
            const localesPath = path.join(__dirname, '../../../../i18n/locales/en')

            it('should have common.json file', () => {
                const filePath = path.join(localesPath, 'common.json')
                expect(fs.existsSync(filePath)).toBe(true)
            })

            it('should have errors.json file', () => {
                const filePath = path.join(localesPath, 'errors.json')
                expect(fs.existsSync(filePath)).toBe(true)
            })

            it('should have validation.json file', () => {
                const filePath = path.join(localesPath, 'validation.json')
                expect(fs.existsSync(filePath)).toBe(true)
            })

            it('should have navigation.json file', () => {
                const filePath = path.join(localesPath, 'navigation.json')
                expect(fs.existsSync(filePath)).toBe(true)
            })

            it('should have valid JSON in all translation files', () => {
                const files = ['common.json', 'errors.json', 'validation.json', 'navigation.json']

                for (const file of files) {
                    const filePath = path.join(localesPath, file)
                    const content = fs.readFileSync(filePath, 'utf-8')

                    expect(() => JSON.parse(content)).not.toThrow()
                }
            })
        })

        describe('initI18n', () => {
            it('should initialize i18next successfully', async () => {
                const { initI18n } = await import('../../src/i18n')

                const instance = await initI18n()

                expect(instance).toBeDefined()
                expect(instance.isInitialized).toBe(true)
            })

            it('should set English as default language', async () => {
                expect(i18next.language).toBe('en')
            })

            it('should have common as default namespace', async () => {
                expect(i18next.options.defaultNS).toBe('common')
            })

            it('should support expected namespaces', async () => {
                const supportedNs = i18next.options.ns as string[]

                expect(supportedNs).toContain('common')
                expect(supportedNs).toContain('errors')
                expect(supportedNs).toContain('validation')
                expect(supportedNs).toContain('navigation')
            })
        })

        describe('t function', () => {
            it('should return key if translation not found', async () => {
                const { t } = await import('../../src/i18n')

                // With empty JSON files, it should return the key itself
                const result = t('nonexistent.key')

                expect(result).toBe('nonexistent.key')
            })

            it('should support namespace prefix', async () => {
                const { t } = await import('../../src/i18n')

                // Test with namespace prefix
                const result = t('errors:some.error')

                expect(result).toBe('some.error')
            })
        })
    })
}
