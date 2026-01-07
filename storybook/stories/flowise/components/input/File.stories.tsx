import type { Meta, StoryObj } from '@storybook/react'
import { File } from '@/ui-component/file/File'
import { fn } from 'storybook/test'

const meta: Meta<typeof File> = {
    title: 'Flowise/Components/Input/File',
    component: File,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded'
    },
    argTypes: {
        value: {
            description: 'Current file value (base64 data URI with filename)',
            control: 'text'
        },
        fileType: {
            description: 'Accepted file types (e.g., ".pdf,.txt")',
            control: 'text'
        },
        formDataUpload: {
            description: 'Use FormData for upload instead of base64',
            control: 'boolean'
        },
        disabled: {
            description: 'Whether the upload button is disabled',
            control: 'boolean'
        }
    },
    args: {
        onChange: fn(),
        onFormDataChange: fn(),
        disabled: false,
        formDataUpload: false
    }
}

export default meta
type Story = StoryObj<typeof File>

export const Default: Story = {
    args: {
        value: ''
    }
}

export const WithFileSelected: Story = {
    args: {
        value: 'data:text/plain;base64,SGVsbG8gV29ybGQ=,filename:example.txt'
    }
}

export const AcceptPDF: Story = {
    args: {
        value: '',
        fileType: '.pdf'
    }
}

export const AcceptImages: Story = {
    args: {
        value: '',
        fileType: '.jpg,.jpeg,.png,.gif'
    }
}

export const AcceptJSON: Story = {
    args: {
        value: '',
        fileType: '.json'
    }
}

export const Disabled: Story = {
    args: {
        value: '',
        disabled: true
    }
}

export const FormDataMode: Story = {
    args: {
        value: '',
        formDataUpload: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Uses FormData for upload instead of converting to base64'
            }
        }
    }
}
