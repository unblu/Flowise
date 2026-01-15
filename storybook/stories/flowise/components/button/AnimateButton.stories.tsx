import type { Meta, StoryObj } from '@storybook/react'
import AnimateButton from '@/ui-component/button/AnimateButton'
import { Button } from '@mui/material'

const meta: Meta<typeof AnimateButton> = {
    title: 'Flowise/Components/Button/AnimateButton',
    component: AnimateButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Wrapper component that adds Framer Motion animations to child elements. Supports scale (hover/tap), slide (directional movement), and rotate animations. Enhances user feedback on interactive elements.'
            }
        }
    },
    argTypes: {
        type: {
            description: 'Animation type',
            control: 'select',
            options: ['scale', 'slide', 'rotate']
        },
        direction: {
            description: 'Direction for slide animation',
            control: 'select',
            options: ['up', 'down', 'left', 'right']
        },
        offset: {
            description: 'Offset distance for slide animation',
            control: { type: 'number', min: 0, max: 50 }
        },
        scale: {
            description: 'Scale factor for scale animation',
            control: { type: 'number', min: 0.5, max: 2, step: 0.1 }
        }
    },
    args: {
        type: 'scale',
        direction: 'right',
        offset: 10
    }
}

export default meta
type Story = StoryObj<typeof AnimateButton>

export const Scale: Story = {
    args: {
        type: 'scale',
        scale: { hover: 1.05, tap: 0.95 },
        children: (
            <Button variant='contained' color='primary'>
                Hover & Click Me
            </Button>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Scale animation - grows slightly on hover (1.05x) and shrinks on click (0.95x). Most common animation type.'
            }
        }
    }
}

export const SlideRight: Story = {
    args: {
        type: 'slide',
        direction: 'right',
        offset: 10,
        children: (
            <Button variant='contained' color='secondary'>
                Slide Right
            </Button>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Slide right animation - moves 10px to the right on hover.'
            }
        }
    }
}

export const SlideUp: Story = {
    args: {
        type: 'slide',
        direction: 'up',
        offset: 10,
        children: (
            <Button variant='contained' color='info'>
                Slide Up
            </Button>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Slide up animation - moves 10px upward on hover.'
            }
        }
    }
}

export const SlideDown: Story = {
    args: {
        type: 'slide',
        direction: 'down',
        offset: 15,
        children: (
            <Button variant='contained' color='warning'>
                Slide Down
            </Button>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Slide down animation - moves 15px downward on hover.'
            }
        }
    }
}

export const Rotate: Story = {
    args: {
        type: 'rotate',
        children: (
            <Button variant='contained' color='error' sx={{ borderRadius: '50%', minWidth: 56, height: 56 }}>
                🔄
            </Button>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Continuous 360° rotation animation'
            }
        }
    }
}
