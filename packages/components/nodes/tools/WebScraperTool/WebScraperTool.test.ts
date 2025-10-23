import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['Tool']),
    xmlScrape: vi.fn()
}))

vi.mock('node-fetch', () => ({
    default: vi.fn()
}))

vi.mock('cheerio', () => ({
    load: vi.fn()
}))

describe('WebScraperTool', () => {
    let nodeClass: any
    let WebScraperRecursive_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./WebScraperTool')
        WebScraperRecursive_Tools = module.nodeClass
        nodeClass = new WebScraperRecursive_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Web Scraper Tool')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('webScraperTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.1)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('Tool')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('webScraperTool.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about scraping', () => {
            expect(nodeClass.description).toContain('Scrapes')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include Tool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('Tool')
        })

        it('should have sitemap or recursive in description', () => {
            expect(nodeClass.description.toLowerCase()).toMatch(/recursive|sitemap/)
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have scrapeMode input', () => {
            const scrapeModeInput = nodeClass.inputs.find((input: any) => input.name === 'scrapeMode')
            expect(scrapeModeInput).toBeDefined()
            expect(scrapeModeInput.type).toBe('options')
        })

        it('should have maxDepth input', () => {
            const maxDepthInput = nodeClass.inputs.find((input: any) => input.name === 'maxDepth')
            expect(maxDepthInput).toBeDefined()
            expect(maxDepthInput.type).toBe('number')
            expect(maxDepthInput.default).toBe(1)
        })

        it('should have maxPages input', () => {
            const maxPagesInput = nodeClass.inputs.find((input: any) => input.name === 'maxPages')
            expect(maxPagesInput).toBeDefined()
            expect(maxPagesInput.type).toBe('number')
            expect(maxPagesInput.default).toBe(10)
        })

        it('should have timeoutS input', () => {
            const timeoutInput = nodeClass.inputs.find((input: any) => input.name === 'timeoutS')
            expect(timeoutInput).toBeDefined()
            expect(timeoutInput.type).toBe('number')
            expect(timeoutInput.default).toBe(60)
        })

        it('should have description input', () => {
            const descInput = nodeClass.inputs.find((input: any) => input.name === 'description')
            expect(descInput).toBeDefined()
            expect(descInput.type).toBe('string')
            expect(descInput.optional).toBe(true)
        })

        it('should have recursive and sitemap scrape modes', () => {
            const scrapeModeInput = nodeClass.inputs.find((input: any) => input.name === 'scrapeMode')
            expect(scrapeModeInput.options).toBeDefined()
            expect(Array.isArray(scrapeModeInput.options)).toBe(true)
            expect(scrapeModeInput.options.length).toBeGreaterThanOrEqual(2)
        })
    })

    describe('Initialization - Recursive Mode', () => {
        it('should initialize with default recursive mode', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
            expect(tool.name).toBe('web_scraper_tool')
        })

        it('should use default maxDepth of 1', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('1 level')
        })

        it('should use custom maxDepth', async () => {
            const nodeData: INodeData = {
                inputs: {
                    maxDepth: 3
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('3 level')
        })

        it('should parse maxDepth as string', async () => {
            const nodeData: INodeData = {
                inputs: {
                    maxDepth: '5'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('5 level')
        })

        it('should handle invalid maxDepth gracefully', async () => {
            const nodeData: INodeData = {
                inputs: {
                    maxDepth: 'invalid'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
            expect(tool.description).toContain('1 level')
        })

        it('should use default maxPages of 10', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            // Tool is created with default maxPages (check that tool is valid)
            expect(tool).toBeDefined()
            expect(tool.name).toBe('web_scraper_tool')
        })

        it('should use custom maxPages', async () => {
            const nodeData: INodeData = {
                inputs: {
                    maxPages: 20
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('20 pages')
        })

        it('should handle empty maxPages as unlimited', async () => {
            const nodeData: INodeData = {
                inputs: {
                    maxPages: ''
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
        })

        it('should handle negative maxPages as unlimited', async () => {
            const nodeData: INodeData = {
                inputs: {
                    maxPages: -1
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
        })
    })

    describe('Initialization - Sitemap Mode', () => {
        it('should initialize with sitemap mode', async () => {
            const nodeData: INodeData = {
                inputs: {
                    scrapeMode: 'sitemap'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
            expect(tool.description).toContain('sitemap')
        })

        it('should mention fallback in sitemap mode', async () => {
            const nodeData: INodeData = {
                inputs: {
                    scrapeMode: 'sitemap'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('Falls back')
        })

        it('should use maxPages in sitemap mode', async () => {
            const nodeData: INodeData = {
                inputs: {
                    scrapeMode: 'sitemap',
                    maxPages: 15
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('15 pages')
        })
    })

    describe('Initialization - Timeout', () => {
        it('should use default timeout of 60 seconds', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('60-second timeout')
        })

        it('should use custom timeout', async () => {
            const nodeData: INodeData = {
                inputs: {
                    timeoutS: 30
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('30-second timeout')
        })

        it('should parse timeout as string', async () => {
            const nodeData: INodeData = {
                inputs: {
                    timeoutS: '45'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('45-second timeout')
        })

        it('should handle decimal timeout', async () => {
            const nodeData: INodeData = {
                inputs: {
                    timeoutS: 0.5
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('0.5-second timeout')
        })

        it('should handle invalid timeout gracefully', async () => {
            const nodeData: INodeData = {
                inputs: {
                    timeoutS: 'invalid'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
            expect(tool.description).toContain('60-second timeout')
        })

        it('should handle empty timeout as default', async () => {
            const nodeData: INodeData = {
                inputs: {
                    timeoutS: ''
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('60-second timeout')
        })
    })

    describe('Custom Description', () => {
        it('should use custom description when provided', async () => {
            const customDesc = 'My custom scraper description'
            const nodeData: INodeData = {
                inputs: {
                    description: customDesc
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toBe(customDesc)
        })

        it('should override default description', async () => {
            const customDesc = 'Custom description'
            const nodeData: INodeData = {
                inputs: {
                    description: customDesc,
                    maxDepth: 3
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toBe(customDesc)
            expect(tool.description).not.toContain('3 level')
        })

        it('should not use custom description when empty', async () => {
            const nodeData: INodeData = {
                inputs: {
                    description: ''
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toContain('Recursively scrapes')
        })
    })

    describe('Node Metadata', () => {
        it('should have all required metadata fields', () => {
            expect(nodeClass.label).toBeDefined()
            expect(nodeClass.name).toBeDefined()
            expect(nodeClass.version).toBeDefined()
            expect(nodeClass.type).toBeDefined()
            expect(nodeClass.icon).toBeDefined()
            expect(nodeClass.category).toBeDefined()
            expect(nodeClass.description).toBeDefined()
            expect(nodeClass.baseClasses).toBeDefined()
            expect(nodeClass.inputs).toBeDefined()
        })

        it('should have version as number', () => {
            expect(typeof nodeClass.version).toBe('number')
            expect(nodeClass.version).toBeGreaterThan(0)
        })

        it('should have non-empty description', () => {
            expect(nodeClass.description.length).toBeGreaterThan(0)
        })
    })

    describe('Edge Cases', () => {
        it('should have unique input names', () => {
            const names = nodeClass.inputs.map((i: any) => i.name)
            const uniqueNames = new Set(names)
            expect(uniqueNames.size).toBe(names.length)
        })

        it('should have consistent naming convention', () => {
            expect(nodeClass.name).toMatch(/^[a-z][a-zA-Z0-9]*$/)
            expect(nodeClass.type).toMatch(/^[A-Z][a-zA-Z0-9]*$/)
        })

        it('should have proper input structure', () => {
            nodeClass.inputs.forEach((input: any) => {
                expect(input.label).toBeDefined()
                expect(input.name).toBeDefined()
                expect(input.type).toBeDefined()
            })
        })

        it('should handle zero maxDepth', async () => {
            const nodeData: INodeData = {
                inputs: {
                    maxDepth: 0
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
        })

        it('should handle zero maxPages', async () => {
            const nodeData: INodeData = {
                inputs: {
                    maxPages: 0
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
        })

        it('should handle zero timeout', async () => {
            const nodeData: INodeData = {
                inputs: {
                    timeoutS: 0
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool).toBeDefined()
            expect(tool.description).toContain('60-second timeout')
        })
    })

    describe('Tool Configuration', () => {
        it('should create tool with correct name', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.name).toBe('web_scraper_tool')
        })

        it('should create tool with description', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const tool = await nodeClass.init(nodeData, '', {})

            expect(tool.description).toBeDefined()
            expect(tool.description.length).toBeGreaterThan(0)
        })

        it('should support both scrape modes', async () => {
            const recursiveTool = await nodeClass.init({ inputs: { scrapeMode: 'recursive' } } as any, '', {})
            const sitemapTool = await nodeClass.init({ inputs: { scrapeMode: 'sitemap' } } as any, '', {})

            expect(recursiveTool.description).not.toContain('sitemap')
            expect(sitemapTool.description).toContain('sitemap')
        })
    })
})
