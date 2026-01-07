import type { Meta, StoryObj } from '@storybook/react'
import { InputSlider } from '@/ui-component/slider/InputSlider'
import { fn } from 'storybook/test'

const meta: Meta<typeof InputSlider> = {
    title: 'Flowise/Components/Input/InputSlider',
    component: InputSlider,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Combined slider and number input for numeric ranges. Slider allows values 0-5000, while the text input accepts up to 10000. Commonly used for maxTokens configuration in LLM nodes.'
            }
        }
    },
    argTypes: {
        value: {
            description: 'Current slider value (0-5000 for slider, 0-10000 for input)',
            control: { type: 'number', min: 0, max: 10000, step: 10 }
        }
    },
    args: {
        onChange: fn()
    }
}

export default meta
type Story = StoryObj<typeof InputSlider>

export const Default: Story = {
    args: {
        value: 0
    },
    parameters: {
        docs: {
            description: {
                story: 'Slider at minimum position (0). Drag the slider or enter a value directly.'
            }
        }
    }
}

export const MidRange: Story = {
    args: {
        value: 2500
    },
    parameters: {
        docs: {
            description: {
                story: 'Slider at middle position. Good default for many LLM configurations.'
            }
        }
    }
}

export const MaxSlider: Story = {
    args: {
        value: 5000
    },
    parameters: {
        docs: {
            description: {
                story: 'Maximum slider position (5000). For higher values, use the input field directly.'
            }
        }
    }
}

export const AboveSliderMax: Story = {
    args: {
        value: 7500
    },
    parameters: {
        docs: {
            description: {
                story: 'Value above slider max (5000) can be entered via the input field (max 10000)'
            }
        }
    }
}

export const MaxValue: Story = {
    args: {
        value: 10000
    },
    parameters: {
        docs: {
            description: {
                story: 'Maximum input value (10000). Slider cannot represent this, but the input field can.'
            }
        }
    }
}
