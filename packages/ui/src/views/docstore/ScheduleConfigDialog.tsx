import { createPortal } from 'react-dom'
import PropTypes from 'prop-types'
import { useState, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import {
    HIDE_CANVAS_DIALOG,
    SHOW_CANVAS_DIALOG,
    enqueueSnackbar as enqueueSnackbarAction,
    closeSnackbar as closeSnackbarAction
} from '@/store/actions'

// Material
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Box,
    Typography,
    OutlinedInput,
    FormControl,
    FormControlLabel,
    RadioGroup,
    Radio,
    Switch,
    Select,
    MenuItem,
    InputLabel,
    Chip,
    Alert,
    Divider,
    CircularProgress,
    Tooltip,
    IconButton
} from '@mui/material'
import { useTheme } from '@mui/material/styles'

// Project imports
import { StyledButton } from '@/ui-component/button/StyledButton'

// Icons
import { IconX, IconCalendarTime, IconRefresh, IconPlayerPlay, IconInfoCircle } from '@tabler/icons-react'

// API
import documentStoreApi from '@/api/documentstore'

// utils
import useNotifier from '@/utils/useNotifier'

// Types for schedule
interface ISchedule {
    id?: string
    storeId: string
    enabled: boolean
    scheduleType: 'cron' | 'interval'
    cronExpression: string | null
    intervalMinutes: number | null
    lastRunAt: string | null
    nextRunAt: string | null
    lastRunStatus: 'success' | 'failed' | 'running' | null
    lastRunError: string | null
    consecutiveFailures: number
    maxFailures: number | null
}

interface ScheduleConfigDialogProps {
    show: boolean
    dialogProps: {
        title: string
        storeId: string
        storeName?: string
    }
    onCancel: () => void
    onConfirm: () => void
}

// Common interval options in minutes
const INTERVAL_OPTIONS = [
    { value: 5, label: '5 minutes' },
    { value: 15, label: '15 minutes' },
    { value: 30, label: '30 minutes' },
    { value: 60, label: '1 hour' },
    { value: 360, label: '6 hours' },
    { value: 720, label: '12 hours' },
    { value: 1440, label: '24 hours' }
]

// Common cron examples
const CRON_EXAMPLES = [
    { expression: '0 0 * * *', description: 'Daily at midnight' },
    { expression: '0 */6 * * *', description: 'Every 6 hours' },
    { expression: '0 0 * * 0', description: 'Weekly on Sunday' },
    { expression: '0 0 1 * *', description: 'Monthly on the 1st' }
]

const ScheduleConfigDialog = ({ show, dialogProps, onCancel, onConfirm }: ScheduleConfigDialogProps) => {
    const portalElement = document.getElementById('portal')
    const theme = useTheme()
    const dispatch = useDispatch()

    useNotifier()

    const enqueueSnackbar = (...args: any[]) => dispatch(enqueueSnackbarAction(...args))
    const closeSnackbar = (...args: any[]) => dispatch(closeSnackbarAction(...args))

    // Form state
    const [enabled, setEnabled] = useState(true)
    const [scheduleType, setScheduleType] = useState<'cron' | 'interval'>('interval')
    const [cronExpression, setCronExpression] = useState('0 0 * * *')
    const [intervalMinutes, setIntervalMinutes] = useState(60)
    const [maxFailures, setMaxFailures] = useState<number | null>(null)

    // UI state
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [triggering, setTriggering] = useState(false)
    const [existingSchedule, setExistingSchedule] = useState<ISchedule | null>(null)
    const [hasSchedule, setHasSchedule] = useState(false)

    // Load existing schedule when dialog opens
    useEffect(() => {
        if (show && dialogProps.storeId) {
            loadSchedule()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, dialogProps.storeId])

    useEffect(() => {
        if (show) dispatch({ type: SHOW_CANVAS_DIALOG })
        else dispatch({ type: HIDE_CANVAS_DIALOG })
        return () => dispatch({ type: HIDE_CANVAS_DIALOG })
    }, [show, dispatch])

    const loadSchedule = async () => {
        setLoading(true)
        try {
            const response = await documentStoreApi.getSchedule(dialogProps.storeId)
            if (response.data) {
                const schedule = response.data as ISchedule
                setExistingSchedule(schedule)
                setHasSchedule(true)
                setEnabled(schedule.enabled)
                setScheduleType(schedule.scheduleType)
                if (schedule.cronExpression) setCronExpression(schedule.cronExpression)
                if (schedule.intervalMinutes) setIntervalMinutes(schedule.intervalMinutes)
                setMaxFailures(schedule.maxFailures)
            }
        } catch (error: any) {
            // 404 means no schedule exists yet - that's fine
            if (error.response?.status !== 404) {
                console.error('Failed to load schedule:', error)
            }
            setHasSchedule(false)
            setExistingSchedule(null)
        } finally {
            setLoading(false)
        }
    }

    const handleSave = async () => {
        setSaving(true)
        try {
            const scheduleData = {
                scheduleType,
                enabled,
                maxFailures,
                ...(scheduleType === 'cron' ? { cronExpression } : { intervalMinutes })
            }

            if (hasSchedule) {
                await documentStoreApi.updateSchedule(dialogProps.storeId, scheduleData)
            } else {
                await documentStoreApi.createSchedule(dialogProps.storeId, scheduleData)
            }

            enqueueSnackbar({
                message: hasSchedule ? 'Schedule updated successfully!' : 'Schedule created successfully!',
                options: {
                    key: new Date().getTime() + Math.random(),
                    variant: 'success',
                    action: (key: any) => (
                        <Button style={{ color: 'white' }} onClick={() => closeSnackbar(key)}>
                            <IconX />
                        </Button>
                    )
                }
            })
            onConfirm()
        } catch (error: any) {
            enqueueSnackbar({
                message: `Failed to save schedule: ${
                    typeof error.response?.data === 'object' ? error.response.data.message : error.response?.data || error.message
                }`,
                options: {
                    key: new Date().getTime() + Math.random(),
                    variant: 'error',
                    persist: true,
                    action: (key: any) => (
                        <Button style={{ color: 'white' }} onClick={() => closeSnackbar(key)}>
                            <IconX />
                        </Button>
                    )
                }
            })
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async () => {
        setSaving(true)
        try {
            await documentStoreApi.deleteSchedule(dialogProps.storeId)
            enqueueSnackbar({
                message: 'Schedule deleted successfully!',
                options: {
                    key: new Date().getTime() + Math.random(),
                    variant: 'success',
                    action: (key: any) => (
                        <Button style={{ color: 'white' }} onClick={() => closeSnackbar(key)}>
                            <IconX />
                        </Button>
                    )
                }
            })
            onConfirm()
        } catch (error: any) {
            enqueueSnackbar({
                message: `Failed to delete schedule: ${
                    typeof error.response?.data === 'object' ? error.response.data.message : error.response?.data || error.message
                }`,
                options: {
                    key: new Date().getTime() + Math.random(),
                    variant: 'error',
                    persist: true,
                    action: (key: any) => (
                        <Button style={{ color: 'white' }} onClick={() => closeSnackbar(key)}>
                            <IconX />
                        </Button>
                    )
                }
            })
        } finally {
            setSaving(false)
        }
    }

    const handleTriggerNow = async () => {
        setTriggering(true)
        try {
            await documentStoreApi.triggerSchedule(dialogProps.storeId)
            enqueueSnackbar({
                message: 'Upsert job queued successfully!',
                options: {
                    key: new Date().getTime() + Math.random(),
                    variant: 'success',
                    action: (key: any) => (
                        <Button style={{ color: 'white' }} onClick={() => closeSnackbar(key)}>
                            <IconX />
                        </Button>
                    )
                }
            })
            // Reload to show updated status
            await loadSchedule()
        } catch (error: any) {
            enqueueSnackbar({
                message: `Failed to trigger schedule: ${
                    typeof error.response?.data === 'object' ? error.response.data.message : error.response?.data || error.message
                }`,
                options: {
                    key: new Date().getTime() + Math.random(),
                    variant: 'error',
                    persist: true,
                    action: (key: any) => (
                        <Button style={{ color: 'white' }} onClick={() => closeSnackbar(key)}>
                            <IconX />
                        </Button>
                    )
                }
            })
        } finally {
            setTriggering(false)
        }
    }

    const formatDate = (dateString: string | null) => {
        if (!dateString) return 'Never'
        return new Date(dateString).toLocaleString()
    }

    const getStatusChip = (status: string | null) => {
        if (!status) return null
        const statusConfig = {
            success: { color: 'success' as const, label: 'Success' },
            failed: { color: 'error' as const, label: 'Failed' },
            running: { color: 'warning' as const, label: 'Running' }
        }
        const config = statusConfig[status as keyof typeof statusConfig]
        if (!config) return null
        return <Chip size='small' color={config.color} label={config.label} />
    }

    const component = show ? (
        <Dialog
            fullWidth
            maxWidth='sm'
            open={show}
            onClose={onCancel}
            aria-labelledby='schedule-dialog-title'
            aria-describedby='schedule-dialog-description'
        >
            <DialogTitle style={{ fontSize: '1rem' }} id='schedule-dialog-title'>
                <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                        <IconCalendarTime style={{ marginRight: '10px' }} />
                        {dialogProps.title}
                    </div>
                    {hasSchedule && (
                        <Tooltip title='Run Now'>
                            <IconButton onClick={handleTriggerNow} disabled={triggering || !enabled} size='small' color='primary'>
                                {triggering ? <CircularProgress size={20} /> : <IconPlayerPlay size={20} />}
                            </IconButton>
                        </Tooltip>
                    )}
                </div>
            </DialogTitle>
            <DialogContent>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                        <CircularProgress />
                    </Box>
                ) : (
                    <>
                        {/* Enable/Disable Toggle */}
                        <Box sx={{ p: 2 }}>
                            <FormControlLabel
                                control={<Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} color='primary' />}
                                label={
                                    <Typography variant='body1'>
                                        {enabled ? 'Schedule Enabled' : 'Schedule Disabled'}
                                    </Typography>
                                }
                            />
                        </Box>

                        <Divider />

                        {/* Schedule Type Selection */}
                        <Box sx={{ p: 2 }}>
                            <Typography variant='subtitle2' sx={{ mb: 1 }}>
                                Schedule Type
                            </Typography>
                            <FormControl component='fieldset'>
                                <RadioGroup
                                    row
                                    value={scheduleType}
                                    onChange={(e) => setScheduleType(e.target.value as 'cron' | 'interval')}
                                >
                                    <FormControlLabel value='interval' control={<Radio />} label='Interval' />
                                    <FormControlLabel value='cron' control={<Radio />} label='Cron Expression' />
                                </RadioGroup>
                            </FormControl>
                        </Box>

                        {/* Interval Selection */}
                        {scheduleType === 'interval' && (
                            <Box sx={{ p: 2 }}>
                                <FormControl fullWidth size='small'>
                                    <InputLabel>Run Every</InputLabel>
                                    <Select
                                        value={intervalMinutes}
                                        label='Run Every'
                                        onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                                    >
                                        {INTERVAL_OPTIONS.map((option) => (
                                            <MenuItem key={option.value} value={option.value}>
                                                {option.label}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Box>
                        )}

                        {/* Cron Expression Input */}
                        {scheduleType === 'cron' && (
                            <Box sx={{ p: 2 }}>
                                <Typography variant='subtitle2' sx={{ mb: 1 }}>
                                    Cron Expression
                                    <Tooltip title='Standard cron format: minute hour day-of-month month day-of-week'>
                                        <IconButton size='small'>
                                            <IconInfoCircle size={16} />
                                        </IconButton>
                                    </Tooltip>
                                </Typography>
                                <OutlinedInput
                                    size='small'
                                    fullWidth
                                    value={cronExpression}
                                    onChange={(e) => setCronExpression(e.target.value)}
                                    placeholder='0 0 * * *'
                                />
                                <Box sx={{ mt: 1, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                    {CRON_EXAMPLES.map((example) => (
                                        <Chip
                                            key={example.expression}
                                            label={example.description}
                                            size='small'
                                            variant='outlined'
                                            onClick={() => setCronExpression(example.expression)}
                                            sx={{ cursor: 'pointer' }}
                                        />
                                    ))}
                                </Box>
                            </Box>
                        )}

                        <Divider />

                        {/* Auto-disable after failures */}
                        <Box sx={{ p: 2 }}>
                            <Typography variant='subtitle2' sx={{ mb: 1 }}>
                                Auto-disable after consecutive failures (optional)
                                <Tooltip title='Schedule will be automatically disabled after this many consecutive failures. Leave empty to never auto-disable.'>
                                    <IconButton size='small'>
                                        <IconInfoCircle size={16} />
                                    </IconButton>
                                </Tooltip>
                            </Typography>
                            <OutlinedInput
                                size='small'
                                type='number'
                                fullWidth
                                value={maxFailures ?? ''}
                                onChange={(e) => setMaxFailures(e.target.value ? Number(e.target.value) : null)}
                                placeholder='e.g., 3'
                                inputProps={{ min: 1 }}
                            />
                        </Box>

                        {/* Schedule Status (only show if schedule exists) */}
                        {hasSchedule && existingSchedule && (
                            <>
                                <Divider />
                                <Box sx={{ p: 2, backgroundColor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50', borderRadius: 1 }}>
                                    <Typography variant='subtitle2' sx={{ mb: 2 }}>
                                        Schedule Status
                                        <IconButton size='small' onClick={loadSchedule} disabled={loading}>
                                            <IconRefresh size={16} />
                                        </IconButton>
                                    </Typography>
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Typography variant='body2' color='text.secondary'>
                                                Last Run:
                                            </Typography>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <Typography variant='body2'>{formatDate(existingSchedule.lastRunAt)}</Typography>
                                                {getStatusChip(existingSchedule.lastRunStatus)}
                                            </Box>
                                        </Box>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant='body2' color='text.secondary'>
                                                Next Run:
                                            </Typography>
                                            <Typography variant='body2'>
                                                {existingSchedule.enabled ? formatDate(existingSchedule.nextRunAt) : 'Disabled'}
                                            </Typography>
                                        </Box>
                                        {existingSchedule.consecutiveFailures > 0 && (
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <Typography variant='body2' color='text.secondary'>
                                                    Consecutive Failures:
                                                </Typography>
                                                <Typography variant='body2' color='error'>
                                                    {existingSchedule.consecutiveFailures}
                                                    {existingSchedule.maxFailures && ` / ${existingSchedule.maxFailures}`}
                                                </Typography>
                                            </Box>
                                        )}
                                        {existingSchedule.lastRunError && (
                                            <Alert severity='error' sx={{ mt: 1 }}>
                                                <Typography variant='caption'>{existingSchedule.lastRunError}</Typography>
                                            </Alert>
                                        )}
                                    </Box>
                                </Box>
                            </>
                        )}
                    </>
                )}
            </DialogContent>
            <DialogActions sx={{ justifyContent: 'space-between', px: 2, pb: 2 }}>
                <Box>
                    {hasSchedule && (
                        <Button onClick={handleDelete} color='error' disabled={saving}>
                            Delete Schedule
                        </Button>
                    )}
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button onClick={onCancel}>Cancel</Button>
                    <StyledButton variant='contained' onClick={handleSave} disabled={saving || loading}>
                        {saving ? <CircularProgress size={20} /> : hasSchedule ? 'Update Schedule' : 'Create Schedule'}
                    </StyledButton>
                </Box>
            </DialogActions>
        </Dialog>
    ) : null

    return portalElement ? createPortal(component, portalElement) : null
}

ScheduleConfigDialog.propTypes = {
    show: PropTypes.bool,
    dialogProps: PropTypes.object,
    onCancel: PropTypes.func,
    onConfirm: PropTypes.func
}

export default ScheduleConfigDialog
