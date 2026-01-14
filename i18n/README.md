# Internationalization (i18n)

This directory contains translation files for the Flowise application.

## Structure

```
i18n/
└── locales/
    └── en/                      # English (default language)
        ├── common.json          # Common UI elements (buttons, labels, messages)
        ├── errors.json          # Error messages
        ├── validation.json      # Form validation messages
        ├── navigation.json      # Menu items and navigation
        └── views/               # View-specific translations
            ├── chatflows.json
            ├── agentflows.json
            ├── credentials.json
            ├── variables.json
            ├── tools.json
            ├── assistants.json
            ├── documentStores.json
            ├── apiKeys.json
            ├── marketplaces.json
            ├── executions.json
            └── auth.json
```

## Adding Translations

### Key Naming Convention

- Use camelCase for keys
- Use dot notation for nesting: `section.subsection.key`
- Use interpolation for dynamic values: `{{variable}}`

### Example

```json
{
    "buttons": {
        "save": "Save",
        "cancel": "Cancel"
    },
    "messages": {
        "welcome": "Welcome, {{name}}!"
    }
}
```

## Usage

### Frontend (React)

```tsx
import { useTranslation } from 'react-i18next'

const MyComponent = () => {
    const { t } = useTranslation('common')

    return (
        <Button>{t('buttons.save')}</Button>
    )
}
```

### Backend (Node.js)

```typescript
import { t } from '../i18n'

// Use with namespace prefix
const message = t('errors:auth.unauthorized')
```

## Adding a New Language

1. Create a new folder under `locales/` (e.g., `de/` for German)
2. Copy all JSON files from `en/` to the new folder
3. Translate the values (keep the keys the same)
4. Update the supported languages in:
   - `packages/server/src/i18n/index.ts`
   - `packages/ui/src/i18n/index.ts`

## Namespaces

| Namespace | Description |
|-----------|-------------|
| `common` | Reusable UI elements (buttons, labels, generic messages) |
| `errors` | Error messages from backend and frontend |
| `validation` | Form validation messages |
| `navigation` | Menu items, breadcrumbs, navigation labels |
| `chatflows` | Chatflows view specific translations |
| `agentflows` | Agentflows view specific translations |
| `credentials` | Credentials view specific translations |
| `variables` | Variables view specific translations |
| `tools` | Tools view specific translations |
| `assistants` | Assistants view specific translations |
| `documentStores` | Document Stores view specific translations |
| `apiKeys` | API Keys view specific translations |
| `marketplaces` | Marketplaces view specific translations |
| `executions` | Executions view specific translations |
| `auth` | Authentication related translations |
