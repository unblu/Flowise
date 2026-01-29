import PropTypes from 'prop-types'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { vscodeDark } from '@uiw/codemirror-theme-vscode'
import { sublime } from '@uiw/codemirror-theme-sublime'
import { EditorView } from '@codemirror/view'
import { useTheme } from '@mui/material/styles'
import { autocompletion } from '@codemirror/autocomplete'
import { useMemo } from 'react'

export const CodeEditor = ({
    value,
    height,
    theme,
    lang,
    placeholder,
    disabled = false,
    autoFocus = false,
    basicSetup = {},
    completions = [],
    onValueChange
}) => {
    const colorTheme = useTheme()

    // Create autocompletion extension with custom completions
    const autocompleteExtension = useMemo(() => {
        if (!completions || completions.length === 0) {
            return []
        }

        const customCompletionSource = (context) => {
            // Match word characters and $ prefix
            const word = context.matchBefore(/[$\w.]*/)
            if (!word || (word.from === word.to && !context.explicit)) {
                return null
            }

            return {
                from: word.from,
                options: completions.map((item) => ({
                    label: item.label,
                    type: item.type || 'variable',
                    info: item.info || undefined,
                    detail: item.detail || undefined
                }))
            }
        }

        return autocompletion({
            override: [customCompletionSource],
            activateOnTyping: true
        })
    }, [completions])

    const customStyle = EditorView.baseTheme({
        '&': {
            color: '#191b1f',
            padding: '10px'
        },
        '.cm-placeholder': {
            color: 'rgba(120, 120, 120, 0.5)'
        },
        '.cm-content':
            lang !== 'js'
                ? {
                      fontFamily: `'Inter', 'Roboto', 'Arial', sans-serif`,
                      fontSize: '0.95rem',
                      letterSpacing: '0em',
                      fontWeight: 400,
                      lineHeight: '1.5em',
                      color: colorTheme.darkTextPrimary
                  }
                : {}
    })

    return (
        <CodeMirror
            placeholder={placeholder}
            value={value}
            height={height ?? 'calc(100vh - 220px)'}
            theme={theme === 'dark' ? (lang === 'js' ? vscodeDark : sublime) : 'none'}
            extensions={[
                lang === 'js' ? javascript({ jsx: true }) : json(),
                EditorView.lineWrapping,
                customStyle,
                autocompleteExtension
            ].flat()}
            onChange={onValueChange}
            readOnly={disabled}
            editable={!disabled}
            // eslint-disable-next-line
            autoFocus={autoFocus}
            basicSetup={basicSetup}
        />
    )
}

CodeEditor.propTypes = {
    value: PropTypes.string,
    height: PropTypes.string,
    theme: PropTypes.string,
    lang: PropTypes.string,
    placeholder: PropTypes.string,
    disabled: PropTypes.bool,
    autoFocus: PropTypes.bool,
    basicSetup: PropTypes.object,
    completions: PropTypes.arrayOf(
        PropTypes.shape({
            label: PropTypes.string.isRequired,
            type: PropTypes.string,
            info: PropTypes.string,
            detail: PropTypes.string
        })
    ),
    onValueChange: PropTypes.func
}
