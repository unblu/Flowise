import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

// Direct imports - bundled with the app
import commonEn from '../../../../i18n/locales/en/common.json'
import errorsEn from '../../../../i18n/locales/en/errors.json'
import validationEn from '../../../../i18n/locales/en/validation.json'
import navigationEn from '../../../../i18n/locales/en/navigation.json'

// View-specific imports
import chatflowsEn from '../../../../i18n/locales/en/views/chatflows.json'
import agentflowsEn from '../../../../i18n/locales/en/views/agentflows.json'
import credentialsEn from '../../../../i18n/locales/en/views/credentials.json'
import variablesEn from '../../../../i18n/locales/en/views/variables.json'
import toolsEn from '../../../../i18n/locales/en/views/tools.json'
import assistantsEn from '../../../../i18n/locales/en/views/assistants.json'
import documentStoresEn from '../../../../i18n/locales/en/views/documentStores.json'
import apiKeysEn from '../../../../i18n/locales/en/views/apiKeys.json'
import marketplacesEn from '../../../../i18n/locales/en/views/marketplaces.json'
import executionsEn from '../../../../i18n/locales/en/views/executions.json'
import authEn from '../../../../i18n/locales/en/views/auth.json'

const resources = {
    en: {
        common: commonEn,
        errors: errorsEn,
        validation: validationEn,
        navigation: navigationEn,
        chatflows: chatflowsEn,
        agentflows: agentflowsEn,
        credentials: credentialsEn,
        variables: variablesEn,
        tools: toolsEn,
        assistants: assistantsEn,
        documentStores: documentStoresEn,
        apiKeys: apiKeysEn,
        marketplaces: marketplacesEn,
        executions: executionsEn,
        auth: authEn
    }
}

const SUPPORTED_LANGUAGES = ['en']

i18n.use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources,
        fallbackLng: 'en',
        supportedLngs: SUPPORTED_LANGUAGES,
        ns: [
            'common',
            'errors',
            'validation',
            'navigation',
            'chatflows',
            'agentflows',
            'credentials',
            'variables',
            'tools',
            'assistants',
            'documentStores',
            'apiKeys',
            'marketplaces',
            'executions',
            'auth'
        ],
        defaultNS: 'common',

        detection: {
            order: ['querystring', 'localStorage', 'navigator'],
            lookupQuerystring: 'lng',
            lookupLocalStorage: 'preferredLanguage',
            caches: ['localStorage']
        },

        interpolation: {
            escapeValue: false
        },

        react: {
            useSuspense: false
        }
    })

export default i18n
