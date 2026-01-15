import type { Meta, StoryObj } from '@storybook/react'
import { StyledToggleButton } from '@/ui-component/button/StyledButton'
import { useState } from 'react'
import { ToggleButtonGroup, Box } from '@mui/material'
import { IconList, IconLayoutGrid, IconTable, IconCards } from '@tabler/icons-react'

const meta: Meta<typeof StyledToggleButton> = {
    title: 'Flowise/Components/Button/StyledToggleButton',
    component: StyledToggleButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Toggle button component with selected state styling. When selected, displays white text on primary theme color background.'
            }
        }
    },
    argTypes: {
        value: {
            description: 'The value of the button'
        },
        selected: {
            description: 'Whether the button is selected',
            control: 'boolean'
        },
        disabled: {
            description: 'Whether the button is disabled',
            control: 'boolean'
        },
        color: {
            description: 'Color variant',
            control: 'select',
            options: ['primary', 'secondary', 'error', 'warning', 'info', 'success']
        }
    }
}

export default meta
type Story = StoryObj<typeof StyledToggleButton>

export const Default: Story = {
    args: {
        value: 'option',
        children: 'Toggle Me',
        selected: false
    }
}

export const Selected: Story = {
    args: {
        value: 'option',
        children: 'Selected',
        selected: true
    }
}

export const Disabled: Story = {
    args: {
        value: 'option',
        children: 'Disabled',
        disabled: true
    }
}

export const ViewToggle: Story = {
    render: () => {
        const [view, setView] = useState('grid')

        return (
            <ToggleButtonGroup value={view} exclusive onChange={(_, newView) => newView && setView(newView)}>
                <StyledToggleButton value='grid'>
                    <IconLayoutGrid size={20} />
                </StyledToggleButton>
                <StyledToggleButton value='list'>
                    <IconList size={20} />
                </StyledToggleButton>
            </ToggleButtonGroup>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Common use case: Toggle between grid and list view'
            }
        }
    }
}

export const MultipleOptions: Story = {
    render: () => {
        const [selected, setSelected] = useState('cards')

        return (
            <ToggleButtonGroup value={selected} exclusive onChange={(_, newValue) => newValue && setSelected(newValue)}>
                <StyledToggleButton value='cards'>
                    <IconCards size={18} style={{ marginRight: 8 }} />
                    Cards
                </StyledToggleButton>
                <StyledToggleButton value='table'>
                    <IconTable size={18} style={{ marginRight: 8 }} />
                    Table
                </StyledToggleButton>
                <StyledToggleButton value='list'>
                    <IconList size={18} style={{ marginRight: 8 }} />
                    List
                </StyledToggleButton>
            </ToggleButtonGroup>
        )
    }
}

export const TextOnly: Story = {
    render: () => {
        const [alignment, setAlignment] = useState('left')

        return (
            <ToggleButtonGroup value={alignment} exclusive onChange={(_, newValue) => newValue && setAlignment(newValue)}>
                <StyledToggleButton value='left'>Left</StyledToggleButton>
                <StyledToggleButton value='center'>Center</StyledToggleButton>
                <StyledToggleButton value='right'>Right</StyledToggleButton>
            </ToggleButtonGroup>
        )
    }
}

export const WithSecondaryColor: Story = {
    render: () => {
        const [selected, setSelected] = useState('a')

        return (
            <ToggleButtonGroup value={selected} exclusive onChange={(_, newValue) => newValue && setSelected(newValue)}>
                <StyledToggleButton value='a' color='secondary'>
                    Option A
                </StyledToggleButton>
                <StyledToggleButton value='b' color='secondary'>
                    Option B
                </StyledToggleButton>
            </ToggleButtonGroup>
        )
    }
}

export const SizeComparison: Story = {
    render: () => {
        const [small, setSmall] = useState('a')
        const [medium, setMedium] = useState('a')

        return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <ToggleButtonGroup value={small} exclusive size='small' onChange={(_, v) => v && setSmall(v)}>
                    <StyledToggleButton value='a'>Small A</StyledToggleButton>
                    <StyledToggleButton value='b'>Small B</StyledToggleButton>
                </ToggleButtonGroup>
                <ToggleButtonGroup value={medium} exclusive onChange={(_, v) => v && setMedium(v)}>
                    <StyledToggleButton value='a'>Medium A</StyledToggleButton>
                    <StyledToggleButton value='b'>Medium B</StyledToggleButton>
                </ToggleButtonGroup>
            </Box>
        )
    }
}
