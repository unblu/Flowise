import { useState, useEffect, useContext } from 'react'
import { useSelector } from 'react-redux'
import PropTypes from 'prop-types'
import { Chip, Box, Button, IconButton } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { IconTrash, IconPlus } from '@tabler/icons-react'
import NodeInputHandler from '@/views/canvas/NodeInputHandler'
import DocStoreInputHandler from '@/views/docstore/DocStoreInputHandler'
import { showHideInputs } from '@/utils/genericHelper'
import { cloneDeep } from 'lodash'
import { flowContext } from '@/store/context/ReactFlowContext'

export const ArrayRenderer = ({ inputParam, data, disabled, isDocStore = false }) => {
    const [arrayItems, setArrayItems] = useState([]) // these are the actual values. Ex: [{name: 'John', age: 30}, {name: 'Jane', age: 25}]
    const [itemParameters, setItemParameters] = useState([]) // these are the input parameters for each array item. Ex: [{label: 'Name', type: 'string', display: true}, {label: 'age', type: 'number', display: false}]
    const theme = useTheme()
    const customization = useSelector((state) => state.customization)
    const flowContextValue = useContext(flowContext)
    const { reactFlowInstance } = flowContextValue || {}

    // Sync array data to ReactFlow state (ensures data persists on save)
    const syncToReactFlow = (updatedArrayItems) => {
        if (!reactFlowInstance) return

        reactFlowInstance.setNodes((nds) =>
            nds.map((node) => {
                if (node.id === data.id) {
                    return {
                        ...node,
                        data: {
                            ...node.data,
                            inputs: {
                                ...node.data.inputs,
                                [inputParam.name]: updatedArrayItems
                            }
                        }
                    }
                }
                return node
            })
        )
    }

    // Handler for when input values change within array items
    const handleItemInputChange = ({ inputParam: changedParam, newValue }, itemIndex) => {
        // Create deep copy to avoid mutating state directly
        let clonedData = cloneDeep(data)

        // Update the specific array item that changed
        const updatedArrayItems = [...arrayItems]
        const updatedItem = { ...updatedArrayItems[itemIndex] }

        // Reset the value of fields which has show/hide rules, so the old values don't persist
        for (let i = 0; i < inputParam.array.length; i += 1) {
            const fieldDef = inputParam.array[i]
            if (fieldDef.show || fieldDef.hide) {
                updatedItem[fieldDef.name] = fieldDef.default || ''
            }
        }

        // Set the new value for the changed field
        updatedItem[changedParam.name] = newValue
        updatedArrayItems[itemIndex] = updatedItem

        // Update local state and parent data
        setArrayItems(updatedArrayItems)
        data.inputs[inputParam.name] = updatedArrayItems
        clonedData.inputs[inputParam.name] = updatedArrayItems

        // Sync to ReactFlow state to persist on save
        syncToReactFlow(updatedArrayItems)

        // Recalculate display parameters based on new values
        const newItemParams = showHideInputs(clonedData, 'inputParams', cloneDeep(inputParam.array), itemIndex)

        if (newItemParams.length) {
            const updatedItemParams = [...itemParameters]
            updatedItemParams[itemIndex] = newItemParams
            setItemParameters(updatedItemParams)
        }
    }

    // Initialize array items and parameters when component mounts or data changes
    useEffect(() => {
        const initialArrayItems = data.inputs[inputParam.name] || []
        setArrayItems(initialArrayItems)

        // Calculate initial display parameters for each array item
        const initialItemParameters = []
        for (let i = 0; i < initialArrayItems.length; i += 1) {
            const itemParams = showHideInputs(data, 'inputParams', cloneDeep(inputParam.array), i)
            if (itemParams.length) {
                initialItemParameters.push(itemParams)
            }
        }

        setItemParameters(initialItemParameters)
    }, [data, inputParam])

    const isConditionAgentNode = data.name === 'conditionAgentflow' || data.name === 'conditionAgentAgentflow'

    const updateOutputAnchors = (items, type, indexToDelete) => {
        if (isDocStore || !reactFlowInstance || !isConditionAgentNode) return

        const updatedOutputs = items.map((_, i) => ({
            id: `${data.id}-output-${i}`,
            label: i,
            name: i,
            description: `Condition ${i}`
        }))

        // Append ELSE output anchor for conditionAgentflow nodes
        if (data.name === 'conditionAgentflow') {
            updatedOutputs.push({
                id: `${data.id}-output-${items.length}`,
                label: items.length,
                name: items.length,
                description: 'Else'
            })
        }
        data.outputAnchors = updatedOutputs

        reactFlowInstance.setNodes((nodes) =>
            nodes.map((node) => {
                if (node.id === data.id) {
                    return { ...node, data: { ...node.data, outputAnchors: updatedOutputs } }
                }
                return node
            })
        )

        if (type !== 'DELETE') return

        // Remove edges pointing to deleted scenario and reindex remaining edges
        const edges = reactFlowInstance.getEdges()
        const nodeIdPrefix = `${data.id}-output-`

        const updatedEdges = edges
            .filter((edge) => {
                if (!edge.sourceHandle?.startsWith(nodeIdPrefix)) return true
                const outputIndex = parseInt(edge.sourceHandle.slice(nodeIdPrefix.length), 10)
                return outputIndex !== indexToDelete
            })
            .map((edge) => {
                if (!edge.sourceHandle?.startsWith(nodeIdPrefix)) return edge

                const outputIndex = parseInt(edge.sourceHandle.slice(nodeIdPrefix.length), 10)
                if (outputIndex <= indexToDelete) return edge

                const newIndex = outputIndex - 1
                return {
                    ...edge,
                    sourceHandle: `${nodeIdPrefix}${newIndex}`,
                    data: { ...edge.data, edgeLabel: newIndex.toString() }
                }
            })

        reactFlowInstance.setEdges(updatedEdges)
    }

    // Handler for adding new array items
    const handleAddItem = () => {
        // Initialize new item with default values
        let newItem = {}

        for (const fieldDef of inputParam.array) {
            newItem[fieldDef.name] = fieldDef.default || ''
        }

        /*if (inputParam.default?.length) {
            newItem = inputParam.default[0]
        }*/

        // Update array items
        const updatedArrayItems = [...arrayItems, newItem]
        setArrayItems(updatedArrayItems)
        data.inputs[inputParam.name] = updatedArrayItems

        // Sync to ReactFlow state to persist on save
        syncToReactFlow(updatedArrayItems)

        // Calculate display parameters for all items including new one
        const updatedItemParameters = []
        for (let i = 0; i < updatedArrayItems.length; i += 1) {
            const itemParams = showHideInputs(data, 'inputParams', cloneDeep(inputParam.array), i)
            if (itemParams.length) {
                updatedItemParameters.push(itemParams)
            }
        }
        setItemParameters(updatedItemParameters)

        updateOutputAnchors(updatedArrayItems, 'ADD')
    }

    // Handler for deleting array items
    const handleDeleteItem = (indexToDelete) => {
        const updatedArrayItems = arrayItems.filter((_, i) => i !== indexToDelete)
        setArrayItems(updatedArrayItems)
        data.inputs[inputParam.name] = updatedArrayItems

        // Sync to ReactFlow state to persist on save
        syncToReactFlow(updatedArrayItems)

        const updatedItemParameters = itemParameters.filter((_, i) => i !== indexToDelete)
        setItemParameters(updatedItemParameters)

        updateOutputAnchors(updatedArrayItems, 'DELETE', indexToDelete)
    }

    const isDeleteButtonVisible = !isConditionAgentNode || arrayItems.length > 1

    return (
        <>
            {/* Render each array item */}
            {arrayItems.map((itemValues, index) => {
                // Create item data directly from parent data
                const itemData = {
                    ...data,
                    inputs: itemValues,
                    inputParams: itemParameters[index] || []
                }

                return (
                    <Box
                        sx={{
                            p: 2,
                            mt: 2,
                            mb: 1,
                            border: 1,
                            borderColor: theme.palette.grey[900] + 25,
                            borderRadius: 2,
                            position: 'relative'
                        }}
                        key={index}
                    >
                        {/* Delete button for array item */}
                        {isDeleteButtonVisible && (
                            <IconButton
                                title='Delete'
                                onClick={() => handleDeleteItem(index)}
                                sx={{
                                    position: 'absolute',
                                    height: '35px',
                                    width: '35px',
                                    right: 10,
                                    top: 10,
                                    color: customization?.isDarkMode ? theme.palette.grey[300] : 'inherit',
                                    '&:hover': { color: 'red' }
                                }}
                            >
                                <IconTrash />
                            </IconButton>
                        )}

                        <Chip
                            label={`${index}`}
                            size='small'
                            sx={{ position: 'absolute', right: isDeleteButtonVisible ? 45 : 10, top: 16 }}
                        />

                        {/* Render input fields for array item */}
                        {itemParameters[index]
                            .filter((param) => param.display !== false)
                            .map((param, _index) => {
                                if (isDocStore) {
                                    return (
                                        <DocStoreInputHandler
                                            disabled={disabled}
                                            key={_index}
                                            inputParam={param}
                                            data={itemData}
                                            onNodeDataChange={({ inputParam, newValue }) => {
                                                handleItemInputChange({ inputParam, newValue }, index)
                                            }}
                                        />
                                    )
                                }
                                return (
                                    <NodeInputHandler
                                        disabled={disabled}
                                        key={_index}
                                        inputParam={param}
                                        data={itemData}
                                        isAdditionalParams={true}
                                        parentParamForArray={inputParam}
                                        arrayIndex={index}
                                        onCustomDataChange={({ inputParam, newValue }) => {
                                            handleItemInputChange({ inputParam, newValue }, index)
                                        }}
                                    />
                                )
                            })}
                    </Box>
                )
            })}

            {/* Add new item button */}
            <Button
                fullWidth
                size='small'
                variant='outlined'
                sx={{ borderRadius: '16px', mt: 2 }}
                startIcon={<IconPlus />}
                onClick={handleAddItem}
            >
                Add {inputParam.label}
            </Button>
        </>
    )
}

ArrayRenderer.propTypes = {
    inputParam: PropTypes.object.isRequired,
    data: PropTypes.object.isRequired,
    disabled: PropTypes.bool,
    isDocStore: PropTypes.bool
}
