import type { Meta, StoryObj } from '@storybook/react'
import AnimateButton from '@/ui-component/button/AnimateButton'
import { Button } from '@mui/material'

const meta: Meta<typeof AnimateButton> = {
    title: 'Flowise/Components/Button/AnimateButton',
    component: AnimateButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered'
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
