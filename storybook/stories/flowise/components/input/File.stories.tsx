import type { Meta, StoryObj } from '@storybook/react'
import { File } from '@/ui-component/file/File'
import { fn } from 'storybook/test'

const meta: Meta<typeof File> = {
    title: 'Flowise/Components/Input/File',
    component: File,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'File upload component with drag-and-drop support. Files are encoded as base64 data URIs with filename. Supports file type filtering and FormData mode for large files. Used for uploading documents, images, and configuration files.'
            }
        }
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
    },
    parameters: {
        docs: {
            description: {
                story: 'Empty file upload field. Click or drag a file to upload.'
            }
        }
    }
}

export const WithFileSelected: Story = {
    args: {
        value: 'data:text/plain;base64,SGVsbG8gV29ybGQ=,filename:example.txt'
    },
    parameters: {
        docs: {
            description: {
                story: 'File already selected. The value contains base64 data and filename.'
            }
        }
    }
}

export const AcceptPDF: Story = {
    args: {
        value: '',
        fileType: '.pdf'
    },
    parameters: {
        docs: {
            description: {
                story: 'Only PDF files can be uploaded. Used for document loaders.'
            }
        }
    }
}

export const AcceptImages: Story = {
    args: {
        value: '',
        fileType: '.jpg,.jpeg,.png,.gif'
    },
    parameters: {
        docs: {
            description: {
                story: 'Only image files accepted. Useful for vision models or avatar uploads.'
            }
        }
    }
}

export const AcceptJSON: Story = {
    args: {
        value: '',
        fileType: '.json'
    },
    parameters: {
        docs: {
            description: {
                story: 'Only JSON files accepted. Used for importing configurations.'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        value: '',
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled file upload - user cannot select files.'
            }
        }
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
