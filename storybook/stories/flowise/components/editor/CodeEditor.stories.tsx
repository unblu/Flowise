import type { Meta, StoryObj } from '@storybook/react'
import { CodeEditor } from '@/ui-component/editor/CodeEditor'
import { fn } from 'storybook/test'
import { Box, Typography } from '@mui/material'

const meta: Meta<typeof CodeEditor> = {
    title: 'Flowise/Components/Editor/CodeEditor',
    component: CodeEditor,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Code editor component based on CodeMirror. Supports JavaScript (with JSX) and JSON syntax highlighting. Includes VS Code Dark and Sublime themes.'
            }
        }
    },
    argTypes: {
        value: {
            description: 'The code content',
            control: 'text'
        },
        height: {
            description: 'Editor height (CSS value)',
            control: 'text'
        },
        theme: {
            description: 'Color theme',
            control: 'select',
            options: ['light', 'dark']
        },
        lang: {
            description: 'Programming language',
            control: 'select',
            options: ['js', 'json']
        },
        placeholder: {
            description: 'Placeholder text when empty',
            control: 'text'
        },
        disabled: {
            description: 'Make editor read-only',
            control: 'boolean'
        },
        autoFocus: {
            description: 'Auto focus on mount',
            control: 'boolean'
        },
        onValueChange: {
            description: 'Callback when value changes'
        }
    },
    args: {
        onValueChange: fn()
    }
}

export default meta
type Story = StoryObj<typeof CodeEditor>

const sampleJavaScript = `// Sample JavaScript code
function greet(name) {
    return \`Hello, \${name}!\`
}

const users = ['Alice', 'Bob', 'Charlie']
users.forEach(user => {
    console.log(greet(user))
})

export default greet`

const sampleJSON = `{
    "name": "Flowise",
    "version": "2.0.0",
    "description": "Low-code LLM Apps Builder",
    "features": [
        "Visual Flow Builder",
        "LangChain Integration",
        "Vector Store Support"
    ],
    "config": {
        "port": 3000,
        "debug": true
    }
}`

export const JavaScript: Story = {
    args: {
        value: sampleJavaScript,
        lang: 'js',
        theme: 'dark',
        height: '300px'
    }
}

export const JSON: Story = {
    args: {
        value: sampleJSON,
        lang: 'json',
        theme: 'light',
        height: '300px'
    }
}

export const DarkTheme: Story = {
    args: {
        value: sampleJavaScript,
        lang: 'js',
        theme: 'dark',
        height: '300px'
    },
    parameters: {
        docs: {
            description: {
                story: 'JavaScript editor with VS Code Dark theme'
            }
        }
    }
}

export const LightTheme: Story = {
    args: {
        value: sampleJSON,
        lang: 'json',
        theme: 'light',
        height: '300px'
    },
    parameters: {
        docs: {
            description: {
                story: 'JSON editor with light theme (no syntax theme applied)'
            }
        }
    }
}

export const WithPlaceholder: Story = {
    args: {
        value: '',
        lang: 'js',
        theme: 'dark',
        height: '200px',
        placeholder: 'Enter your JavaScript code here...'
    }
}

export const Disabled: Story = {
    args: {
        value: sampleJavaScript,
        lang: 'js',
        theme: 'dark',
        height: '300px',
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Read-only editor - cells cannot be edited'
            }
        }
    }
}

export const CustomHeight: Story = {
    args: {
        value: sampleJSON,
        lang: 'json',
        theme: 'light',
        height: '150px'
    }
}

export const FunctionEditor: Story = {
    args: {
        value: `// Custom function for node processing
async function processInput(input, options) {
    const { apiKey, model } = options

    // Transform input
    const processed = input.trim().toLowerCase()

    // Call external API
    const response = await fetch('/api/process', {
        method: 'POST',
        headers: { 'Authorization': \`Bearer \${apiKey}\` },
        body: JSON.stringify({ text: processed, model })
    })

    return response.json()
}`,
        lang: 'js',
        theme: 'dark',
        height: '350px'
    },
    parameters: {
        docs: {
            description: {
                story: 'Example of editing a custom function for Flowise nodes'
            }
        }
    }
}

export const ConfigEditor: Story = {
    args: {
        value: `{
    "chatflowId": "abc123",
    "sessionId": "user-session-456",
    "streaming": true,
    "overrideConfig": {
        "temperature": 0.7,
        "maxTokens": 2000,
        "topP": 0.9
    },
    "chatHistory": []
}`,
        lang: 'json',
        theme: 'light',
        height: '280px'
    },
    parameters: {
        docs: {
            description: {
                story: 'Example of editing chatflow configuration JSON'
            }
        }
    }
}

export const SideBySideComparison: Story = {
    render: () => (
        <Box sx={{ display: 'flex', gap: 2 }}>
            <Box sx={{ flex: 1 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    JavaScript (Dark Theme)
                </Typography>
                <CodeEditor value={sampleJavaScript} lang="js" theme="dark" height="250px" />
            </Box>
            <Box sx={{ flex: 1 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    JSON (Light Theme)
                </Typography>
                <CodeEditor value={sampleJSON} lang="json" theme="light" height="250px" />
            </Box>
        </Box>
    )
}
