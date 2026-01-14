import type { Meta, StoryObj } from '@storybook/react'
import { CodeBlock } from '@/ui-component/markdown/CodeBlock'
import { Box } from '@mui/material'

const meta: Meta<typeof CodeBlock> = {
    title: 'Flowise/Components/Markdown/CodeBlock',
    component: CodeBlock,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Syntax-highlighted code display using Prism. Header bar with language label, copy-to-clipboard button with popover confirmation, and download button. Supports multiple programming languages.'
            }
        }
    },
    argTypes: {
        language: {
            description: 'Programming language for syntax highlighting',
            control: 'select',
            options: ['javascript', 'typescript', 'python', 'java', 'go', 'rust', 'sql', 'html', 'css', 'shell', 'json']
        },
        value: {
            description: 'Code content to display',
            control: 'text'
        },
        isFullWidth: {
            description: 'Use full width or fixed 300px width',
            control: 'boolean'
        },
        chatflowid: {
            description: 'Chatflow ID for download filename',
            control: 'text'
        }
    },
    args: {
        isFullWidth: true,
        chatflowid: 'demo-chatflow'
    }
}

export default meta
type Story = StoryObj<typeof CodeBlock>

export const JavaScript: Story = {
    args: {
        language: 'javascript',
        value: `function fetchData(url) {
    return fetch(url)
        .then(response => response.json())
        .then(data => {
            console.log('Data received:', data);
            return data;
        })
        .catch(error => {
            console.error('Error:', error);
            throw error;
        });
}

fetchData('https://api.example.com/data');`
    }
}

export const TypeScript: Story = {
    args: {
        language: 'typescript',
        value: `interface User {
    id: number;
    name: string;
    email: string;
    createdAt: Date;
}

async function getUser(id: number): Promise<User> {
    const response = await fetch(\`/api/users/\${id}\`);
    if (!response.ok) {
        throw new Error('User not found');
    }
    return response.json();
}

export { User, getUser };`
    }
}

export const Python: Story = {
    args: {
        language: 'python',
        value: `from langchain import OpenAI, LLMChain
from langchain.prompts import PromptTemplate

def create_chain():
    """Create a simple LLM chain."""
    template = """Question: {question}

    Answer: Let me think step by step."""

    prompt = PromptTemplate(
        template=template,
        input_variables=["question"]
    )

    llm = OpenAI(temperature=0.7)
    chain = LLMChain(llm=llm, prompt=prompt)

    return chain

if __name__ == "__main__":
    chain = create_chain()
    result = chain.run("What is AI?")
    print(result)`
    }
}

export const SQL: Story = {
    args: {
        language: 'sql',
        value: `-- Create users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert sample data
INSERT INTO users (username, email) VALUES
    ('john_doe', 'john@example.com'),
    ('jane_smith', 'jane@example.com');

-- Query with join
SELECT u.username, COUNT(o.id) as order_count
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
GROUP BY u.id
HAVING COUNT(o.id) > 5
ORDER BY order_count DESC;`
    }
}

export const JSON: Story = {
    args: {
        language: 'json',
        value: `{
    "chatflow": {
        "id": "abc123",
        "name": "Customer Support Bot",
        "nodes": [
            {
                "type": "chatOpenAI",
                "model": "gpt-4",
                "temperature": 0.7
            },
            {
                "type": "vectorStore",
                "provider": "pinecone"
            }
        ],
        "settings": {
            "streaming": true,
            "maxTokens": 2000
        }
    }
}`
    }
}

export const Shell: Story = {
    args: {
        language: 'shell',
        value: `#!/bin/bash

# Install dependencies
npm install

# Build the project
npm run build

# Run database migrations
npm run migration:run

# Start the server
export PORT=3000
export NODE_ENV=production
npm start

echo "Server started on port $PORT"`
    }
}

export const HTML: Story = {
    args: {
        language: 'html',
        value: `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Flowise Chat Widget</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    <div id="chat-container">
        <div class="chat-header">
            <h1>AI Assistant</h1>
        </div>
        <div class="chat-messages" id="messages"></div>
        <div class="chat-input">
            <input type="text" placeholder="Type your message...">
            <button onclick="sendMessage()">Send</button>
        </div>
    </div>
    <script src="chat.js"></script>
</body>
</html>`
    }
}

export const CSS: Story = {
    args: {
        language: 'css',
        value: `.chat-container {
    display: flex;
    flex-direction: column;
    max-width: 400px;
    height: 600px;
    border-radius: 12px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    overflow: hidden;
}

.chat-header {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    padding: 16px;
    font-weight: bold;
}

.chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 16px;
}

.message {
    margin-bottom: 12px;
    padding: 10px 14px;
    border-radius: 18px;
    max-width: 80%;
}

.message.user {
    background: #007bff;
    color: white;
    margin-left: auto;
}`
    }
}

export const Go: Story = {
    args: {
        language: 'go',
        value: `package main

import (
    "encoding/json"
    "fmt"
    "net/http"
)

type Response struct {
    Message string \`json:"message"\`
    Status  int    \`json:"status"\`
}

func handler(w http.ResponseWriter, r *http.Request) {
    response := Response{
        Message: "Hello from Flowise!",
        Status:  200,
    }

    w.Header().Set("Content-Type", "application/json")
    json.NewEncoder(w).Encode(response)
}

func main() {
    http.HandleFunc("/api/hello", handler)
    fmt.Println("Server starting on :8080")
    http.ListenAndServe(":8080", nil)
}`
    }
}

export const FixedWidth: Story = {
    args: {
        language: 'javascript',
        isFullWidth: false,
        value: `const add = (a, b) => a + b;
const result = add(2, 3);
console.log(result);`
    },
    parameters: {
        docs: {
            description: {
                story: 'Code block with fixed 300px width'
            }
        }
    }
}

export const ShortCode: Story = {
    args: {
        language: 'javascript',
        value: `console.log('Hello, World!');`
    }
}
