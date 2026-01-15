import i18next from 'i18next'
import Backend from 'i18next-fs-backend'
import path from 'path'
import logger from '../utils/logger'

export const initI18n = async () => {
    try {
        await i18next.use(Backend).init({
            lng: 'en',
            fallbackLng: 'en',
            supportedLngs: ['en'],
            ns: ['common', 'errors', 'validation', 'navigation'],
            defaultNS: 'common',
            backend: {
                loadPath: path.join(__dirname, '../../../../i18n/locales/{{lng}}/{{ns}}.json')
            },
            interpolation: {
                escapeValue: false
            }
        })

        return i18next
    } catch (error) {
        logger.error({ err: error }, 'Failed to initialize i18n')
        throw error
    }
}

export const t = i18next.t.bind(i18next)
export default i18next
