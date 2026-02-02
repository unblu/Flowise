import express from 'express'
import chatflowsController from '../../controllers/chatflows'
import { checkAnyPermission, checkPermission } from '../../unblu/rbac/PermissionCheck'
const router = express.Router()

// CREATE
router.post('/', checkAnyPermission('chatflows:create,chatflows:update'), chatflowsController.saveChatflow)

// READ
router.get('/', checkAnyPermission('chatflows:view,chatflows:update'), chatflowsController.getAllChatflows)
router.get(['/', '/:id'], checkAnyPermission('chatflows:view,chatflows:update,chatflows:delete'), chatflowsController.getChatflowById)
router.get(['/apikey/', '/apikey/:apikey'], chatflowsController.getChatflowByApiKey)

// UPDATE
router.put(['/', '/:id'], checkAnyPermission('chatflows:create,chatflows:update'), chatflowsController.updateChatflow)

// DELETE
router.delete(['/', '/:id'], checkPermission('chatflows:delete'), chatflowsController.deleteChatflow)

// CHECK FOR CHANGE
router.get('/has-changed/:id/:lastUpdatedDateTime', chatflowsController.checkIfChatflowHasChanged)

// GET FLATTENED FLOW (for debugging ExecuteFlow nodes)
router.get('/:id/flattened', checkAnyPermission('chatflows:view,chatflows:update,agentflows:view,agentflows:update'), chatflowsController.getFlattenedChatflow)

// OBSERVABILITY TRACES
// GET traces - list all sessions with traces for a chatflow
router.get('/:id/traces', checkAnyPermission('chatflows:view,chatflows:update,agentflows:view,agentflows:update'), chatflowsController.getChatflowTraces)
// GET traces for a specific session
router.get('/:id/traces/:sessionId', checkAnyPermission('chatflows:view,chatflows:update,agentflows:view,agentflows:update'), chatflowsController.getSessionTraces)
// DELETE traces - clear all traces for a chatflow
router.delete('/:id/traces', checkPermission('chatflows:delete'), chatflowsController.clearChatflowTraces)
// DELETE traces for a specific session
router.delete('/:id/traces/:sessionId', checkPermission('chatflows:delete'), chatflowsController.clearSessionTraces)

export default router
