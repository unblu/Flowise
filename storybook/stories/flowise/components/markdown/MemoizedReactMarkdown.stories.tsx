import type { Meta, StoryObj } from '@storybook/react'
import { MemoizedReactMarkdown } from '@/ui-component/markdown/MemoizedReactMarkdown'
import { Box } from '@mui/material'

const meta: Meta<typeof MemoizedReactMarkdown> = {
    title: 'Flowise/Components/Markdown/MemoizedReactMarkdown',
    component: MemoizedReactMarkdown,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Performance-optimized React Markdown renderer. Supports LaTeX math (auto-detected), GitHub-flavored markdown via remark-gfm, and custom code block rendering. Memoized to prevent unnecessary re-renders.'
            }
        }
    },
    argTypes: {
        children: {
            description: 'Markdown content to render',
            control: 'text'
        },
        isFullWidth: {
            description: 'Code blocks use full width',
            control: 'boolean'
        },
        forceMath: {
            description: 'Force enable math rendering',
            control: 'boolean'
        },
        disableMath: {
            description: 'Disable math rendering',
            control: 'boolean'
        }
    },
    decorators: [
        (Story) => (
            <Box sx={{ maxWidth: 800 }}>
                <Story />
            </Box>
        )
    ]
}

export default meta
type Story = StoryObj<typeof MemoizedReactMarkdown>

export const Default: Story = {
    args: {
        children: `# Hello World

This is a simple markdown example with **bold** and *italic* text.

- List item 1
- List item 2
- List item 3`
    }
}

export const WithHeadings: Story = {
    args: {
        children: `# Heading 1
## Heading 2
### Heading 3
#### Heading 4
##### Heading 5
###### Heading 6

Regular paragraph text below the headings.`
    }
}

export const WithCodeBlock: Story = {
    args: {
        children: `Here's a JavaScript code example:

\`\`\`javascript
function greet(name) {
    console.log(\`Hello, \${name}!\`);
    return { message: 'Success' };
}

greet('World');
\`\`\`

And some inline \`code\` as well.`
    }
}

export const WithPythonCode: Story = {
    args: {
        children: `Python example:

\`\`\`python
def calculate_sum(numbers):
    """Calculate the sum of a list of numbers."""
    total = 0
    for num in numbers:
        total += num
    return total

result = calculate_sum([1, 2, 3, 4, 5])
print(f"Sum: {result}")
\`\`\``
    }
}

export const WithTable: Story = {
    args: {
        children: `## Data Table

| Name | Type | Description |
|------|------|-------------|
| model | string | The LLM model name |
| temperature | number | Creativity setting (0-1) |
| maxTokens | number | Maximum response length |
| streaming | boolean | Enable streaming responses |`
    }
}

export const WithLinks: Story = {
    args: {
        children: `## Resources

Check out these links:
- [Flowise Documentation](https://docs.flowiseai.com)
- [GitHub Repository](https://github.com/FlowiseAI/Flowise)
- [Community Discord](https://discord.gg/flowise)

You can also use inline links like [this one](https://example.com).`
    }
}

export const WithBlockquote: Story = {
    args: {
        children: `## Quote Example

> This is a blockquote. It can be used to highlight important information or quotes from other sources.
>
> It can span multiple paragraphs.

Regular text continues here.`
    }
}

export const WithTaskList: Story = {
    args: {
        children: `## Task List

- [x] Create project structure
- [x] Set up Storybook
- [ ] Add more components
- [ ] Write documentation
- [ ] Deploy to production`
    }
}

export const WithMath: Story = {
    args: {
        forceMath: true,
        children: `## Mathematical Equations

The quadratic formula:

$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$

Einstein's famous equation: $E = mc^2$

The sum formula:

$$\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}$$`
    },
    parameters: {
        docs: {
            description: {
                story: 'Markdown with LaTeX math equations rendered via MathJax'
            }
        }
    }
}

export const MixedContent: Story = {
    args: {
        children: `# AI Assistant Response

Here's how to use the **Flowise API**:

## Installation

\`\`\`bash
npm install flowise-sdk
\`\`\`

## Quick Start

\`\`\`javascript
import { FlowiseClient } from 'flowise-sdk';

const client = new FlowiseClient({
    baseUrl: 'http://localhost:3000'
});

const response = await client.predict({
    chatflowId: 'your-chatflow-id',
    question: 'Hello!'
});
\`\`\`

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| baseUrl | - | API endpoint URL |
| apiKey | - | Authentication key |
| timeout | 30000 | Request timeout (ms) |

> **Note:** Always keep your API key secure and never expose it in client-side code.

For more information, visit the [documentation](https://docs.flowiseai.com).`
    }
}

export const LongContent: Story = {
    args: {
        children: `# Comprehensive Guide to RAG Pipelines

## Introduction

Retrieval-Augmented Generation (RAG) is a technique that enhances LLM responses by providing relevant context from external knowledge sources.

## Architecture

The basic RAG pipeline consists of:

1. **Document Loading** - Import documents from various sources
2. **Text Splitting** - Break documents into manageable chunks
3. **Embedding Generation** - Convert text to vector representations
4. **Vector Storage** - Store embeddings in a vector database
5. **Retrieval** - Find relevant chunks based on query similarity
6. **Generation** - Use retrieved context to generate responses

## Implementation

\`\`\`python
from langchain import OpenAI, VectorStore
from langchain.chains import RetrievalQA

# Initialize components
llm = OpenAI(temperature=0)
vectorstore = VectorStore.from_documents(documents)

# Create RAG chain
qa_chain = RetrievalQA.from_chain_type(
    llm=llm,
    chain_type="stuff",
    retriever=vectorstore.as_retriever()
)

# Query
response = qa_chain.run("What is RAG?")
\`\`\`

## Best Practices

- Use appropriate chunk sizes (typically 500-1000 tokens)
- Choose embedding models that match your use case
- Implement proper error handling
- Monitor retrieval quality metrics

## Conclusion

RAG pipelines are essential for building knowledge-grounded AI applications.`
    }
}
