import { IComponentNodes, IComponentCredentials } from './Interface'
import path from 'path'
import { getNodeModulesPackagePath } from './utils'
import { promises } from 'fs'
import { nodeRegistry, credentialRegistry, ICommonObject } from 'flowise-components'
import logger from './utils/logger'
import { appConfig } from './AppConfig'
import { convertIconToBase64, DEFAULT_CREDENTIAL_ICON_BASE64 } from './utils/iconUtils'

export class NodesPool {
    componentNodes: IComponentNodes = {}
    componentCredentials: IComponentCredentials = {}
    private credentialIconPath: ICommonObject = {}

    /**
     * Initialize to get all nodes & credentials
     */
    async initialize() {
        await this.initializeNodes()
        await this.initializeCredentials()
    }

    /**
     * Initialize nodes from static registry (enables hot reload)
     */
    private async initializeNodes() {
        const disabled_nodes = process.env.DISABLED_NODES ? process.env.DISABLED_NODES.split(',') : []
        const packagePath = getNodeModulesPackagePath('flowise-components')
        const nodesBasePath = path.join(packagePath, 'dist', 'nodes')

        for (const entry of nodeRegistry) {
            try {
                const newNodeInstance = new entry.nodeClass()

                // Resolve icon path using the entry's relative path
                if (
                    newNodeInstance.icon &&
                    (newNodeInstance.icon.endsWith('.svg') ||
                        newNodeInstance.icon.endsWith('.png') ||
                        newNodeInstance.icon.endsWith('.jpg'))
                ) {
                    const nodeIconAbsolutePath = path.join(nodesBasePath, entry.path, newNodeInstance.icon)
                    newNodeInstance.icon = nodeIconAbsolutePath

                    // Store icon path for componentCredentials
                    if (newNodeInstance.credential && newNodeInstance.credential.credentialNames) {
                        for (const credName of newNodeInstance.credential.credentialNames) {
                            this.credentialIconPath[credName] = nodeIconAbsolutePath
                        }
                    }
                }

                const skipCategories = ['Analytic', 'SpeechToText']
                const conditionOne = !skipCategories.includes(newNodeInstance.category)

                const isCommunityNodesAllowed = appConfig.showCommunityNodes
                const isAuthorPresent = newNodeInstance.author
                let conditionTwo = true
                if (!isCommunityNodesAllowed && isAuthorPresent) conditionTwo = false

                const isDisabled = disabled_nodes.includes(newNodeInstance.name)

                if (conditionOne && conditionTwo && !isDisabled) {
                    // Store the node class reference for later instantiation
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    ;(newNodeInstance as any).nodeClass = entry.nodeClass
                    this.componentNodes[newNodeInstance.name] = newNodeInstance
                }
            } catch (err) {
                logger.error({ err, path: entry.path }, '❌ [server]: Error initializing node')
            }
        }
    }

    /**
     * Initialize credentials from static registry (enables hot reload)
     */
    private async initializeCredentials() {
        const packagePath = getNodeModulesPackagePath('flowise-components')
        const credentialsBasePath = path.join(packagePath, 'dist', 'credentials')

        for (const entry of credentialRegistry) {
            try {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const newCredInstance = new entry.credClass() as any

                // Standard behavior: Icon from node that references this credential
                if (this.credentialIconPath[newCredInstance.name]) {
                    newCredInstance.icon = this.credentialIconPath[newCredInstance.name]
                } else {
                    // UNBLU EXTENSION: Support for standalone credentials without node reference
                    // Standalone credentials (like unbluApi) are not referenced by any node,
                    // so they don't get an icon through the standard mechanism.
                    // This extension looks for an icon file in the credentials directory
                    // with the same name as the credential (e.g., unbluApi.svg for unbluApi credential).
                    const possibleIconExtensions = ['.svg', '.png', '.jpg']
                    for (const ext of possibleIconExtensions) {
                        const iconPath = path.join(credentialsBasePath, `${newCredInstance.name}${ext}`)
                        try {
                            await promises.access(iconPath, promises.constants.F_OK)
                            newCredInstance.icon = iconPath
                            break
                        } catch {
                            // File doesn't exist with this extension, continue to next
                        }
                    }
                }

                // Convert icon path to Base64 data URL, or use default fallback icon
                if (newCredInstance.icon) {
                    newCredInstance.icon = await convertIconToBase64(newCredInstance.icon)
                }
                // If still no icon (either wasn't set or conversion failed), use default
                if (!newCredInstance.icon) {
                    newCredInstance.icon = DEFAULT_CREDENTIAL_ICON_BASE64
                }

                // Store the credential class reference for later instantiation
                newCredInstance.credClass = entry.credClass
                this.componentCredentials[newCredInstance.name] = newCredInstance
            } catch (err) {
                logger.error({ err, path: entry.path }, '❌ [server]: Error initializing credential')
            }
        }
    }
}
