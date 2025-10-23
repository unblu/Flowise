import { describe, it, expect, beforeEach } from 'vitest'
import {
    _HashedDocument,
    _batch,
    _deduplicateInOrder,
    _getSourceIdAssigner,
    _isBaseDocumentLoader,
    HashedDocumentInterface
} from './indexing'
import { Document, DocumentInterface } from '@langchain/core/documents'

describe('indexing', () => {
    describe('_HashedDocument', () => {
        describe('constructor and basic properties', () => {
            it('should create a hashed document with required fields', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test content',
                    metadata: { source: 'test' },
                    uid: 'test-uid'
                })

                expect(doc.pageContent).toBe('test content')
                expect(doc.metadata).toEqual({ source: 'test' })
                expect(doc.uid).toBe('test-uid')
            })

            it('should initialize without hashes before calculateHashes', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test',
                    metadata: {},
                    uid: 'uid'
                })

                expect(doc.hash_).toBeUndefined()
                expect(doc.contentHash).toBeUndefined()
                expect(doc.metadataHash).toBeUndefined()
            })
        })

        describe('calculateHashes', () => {
            it('should calculate content hash', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test content',
                    metadata: {},
                    uid: 'test-uid'
                })
                doc.calculateHashes()

                expect(doc.contentHash).toBeDefined()
                expect(typeof doc.contentHash).toBe('string')
                expect(doc.contentHash).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
            })

            it('should calculate metadata hash', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test',
                    metadata: { key: 'value' },
                    uid: 'test-uid'
                })
                doc.calculateHashes()

                expect(doc.metadataHash).toBeDefined()
                expect(typeof doc.metadataHash).toBe('string')
                expect(doc.metadataHash).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
            })

            it('should calculate combined hash', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test',
                    metadata: {},
                    uid: 'test-uid'
                })
                doc.calculateHashes()

                expect(doc.hash_).toBeDefined()
                expect(typeof doc.hash_).toBe('string')
                expect(doc.hash_).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
            })

            it('should generate same hash for same content', () => {
                const doc1 = new _HashedDocument({
                    pageContent: 'test content',
                    metadata: { key: 'value' },
                    uid: 'uid1'
                })
                const doc2 = new _HashedDocument({
                    pageContent: 'test content',
                    metadata: { key: 'value' },
                    uid: 'uid2'
                })

                doc1.calculateHashes()
                doc2.calculateHashes()

                expect(doc1.contentHash).toBe(doc2.contentHash)
                expect(doc1.metadataHash).toBe(doc2.metadataHash)
                expect(doc1.hash_).toBe(doc2.hash_)
            })

            it('should generate different hash for different content', () => {
                const doc1 = new _HashedDocument({
                    pageContent: 'content 1',
                    metadata: {},
                    uid: 'uid1'
                })
                const doc2 = new _HashedDocument({
                    pageContent: 'content 2',
                    metadata: {},
                    uid: 'uid2'
                })

                doc1.calculateHashes()
                doc2.calculateHashes()

                expect(doc1.contentHash).not.toBe(doc2.contentHash)
                expect(doc1.hash_).not.toBe(doc2.hash_)
            })

            it('should generate different hash for different metadata', () => {
                const doc1 = new _HashedDocument({
                    pageContent: 'test',
                    metadata: { key: 'value1' },
                    uid: 'uid1'
                })
                const doc2 = new _HashedDocument({
                    pageContent: 'test',
                    metadata: { key: 'value2' },
                    uid: 'uid2'
                })

                doc1.calculateHashes()
                doc2.calculateHashes()

                expect(doc1.metadataHash).not.toBe(doc2.metadataHash)
                expect(doc1.hash_).not.toBe(doc2.hash_)
            })

            it('should use hash as uid if uid is not provided', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test',
                    metadata: {},
                    uid: ''
                })
                doc.calculateHashes()

                expect(doc.uid).toBe(doc.hash_)
            })

            it('should preserve provided uid', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test',
                    metadata: {},
                    uid: 'custom-uid'
                })
                doc.calculateHashes()

                expect(doc.uid).toBe('custom-uid')
                expect(doc.uid).not.toBe(doc.hash_)
            })

            it('should throw error for reserved metadata keys', () => {
                const reservedKeys = ['hash_', 'content_hash', 'metadata_hash']

                reservedKeys.forEach((key) => {
                    const doc = new _HashedDocument({
                        pageContent: 'test',
                        metadata: { [key]: 'value' },
                        uid: 'uid'
                    })

                    expect(() => doc.calculateHashes()).toThrow(`Metadata cannot contain key ${key}`)
                    expect(() => doc.calculateHashes()).toThrow('reserved for internal use')
                })
            })

            it('should handle empty metadata', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test',
                    metadata: {},
                    uid: 'uid'
                })

                expect(() => doc.calculateHashes()).not.toThrow()
                expect(doc.metadataHash).toBeDefined()
            })

            it('should handle complex nested metadata', () => {
                const doc = new _HashedDocument({
                    pageContent: 'test',
                    metadata: {
                        level1: {
                            level2: {
                                level3: 'value'
                            }
                        },
                        array: [1, 2, 3]
                    },
                    uid: 'uid'
                })

                expect(() => doc.calculateHashes()).not.toThrow()
                expect(doc.metadataHash).toBeDefined()
            })
        })

        describe('toDocument', () => {
            it('should convert to Document interface', () => {
                const hashedDoc = new _HashedDocument({
                    pageContent: 'test content',
                    metadata: { source: 'test' },
                    uid: 'test-uid'
                })
                hashedDoc.calculateHashes()

                const doc = hashedDoc.toDocument()

                expect(doc).toBeInstanceOf(Document)
                expect(doc.pageContent).toBe('test content')
                expect(doc.metadata).toEqual({ source: 'test' })
            })

            it('should not include hash fields in converted document', () => {
                const hashedDoc = new _HashedDocument({
                    pageContent: 'test',
                    metadata: { key: 'value' },
                    uid: 'uid'
                })
                hashedDoc.calculateHashes()

                const doc = hashedDoc.toDocument()

                expect((doc as any).hash_).toBeUndefined()
                expect((doc as any).contentHash).toBeUndefined()
                expect((doc as any).metadataHash).toBeUndefined()
                expect((doc as any).uid).toBeUndefined()
            })
        })

        describe('fromDocument', () => {
            it('should create HashedDocument from Document', () => {
                const doc = new Document({
                    pageContent: 'test content',
                    metadata: { source: 'test' }
                })

                const hashedDoc = _HashedDocument.fromDocument(doc, 'custom-uid')

                expect(hashedDoc).toBeInstanceOf(_HashedDocument)
                expect(hashedDoc.pageContent).toBe('test content')
                expect(hashedDoc.metadata).toEqual({ source: 'test' })
                expect(hashedDoc.uid).toBe('custom-uid')
                expect(hashedDoc.hash_).toBeDefined()
            })

            it('should automatically calculate hashes', () => {
                const doc = new Document({
                    pageContent: 'test',
                    metadata: {}
                })

                const hashedDoc = _HashedDocument.fromDocument(doc, 'uid')

                expect(hashedDoc.hash_).toBeDefined()
                expect(hashedDoc.contentHash).toBeDefined()
                expect(hashedDoc.metadataHash).toBeDefined()
            })

            it('should use provided uid', () => {
                const doc = new Document({
                    pageContent: 'test',
                    metadata: {}
                })

                const hashedDoc = _HashedDocument.fromDocument(doc, 'my-uid')

                expect(hashedDoc.uid).toBe('my-uid')
            })

            it('should use document uid if not provided', () => {
                const doc = new Document({
                    pageContent: 'test',
                    metadata: {}
                }) as any
                doc.uid = 'doc-uid'

                const hashedDoc = _HashedDocument.fromDocument(doc)

                expect(hashedDoc.uid).toBe('doc-uid')
            })
        })
    })

    describe('_batch', () => {
        it('should batch array into specified size', () => {
            const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
            const batches = _batch(3, items)

            expect(batches).toEqual([[1, 2, 3], [4, 5, 6], [7, 8, 9], [10]])
        })

        it('should handle exact multiple of batch size', () => {
            const items = [1, 2, 3, 4, 5, 6]
            const batches = _batch(3, items)

            expect(batches).toEqual([[1, 2, 3], [4, 5, 6]])
        })

        it('should handle single batch', () => {
            const items = [1, 2, 3]
            const batches = _batch(5, items)

            expect(batches).toEqual([[1, 2, 3]])
        })

        it('should handle empty array', () => {
            const items: number[] = []
            const batches = _batch(3, items)

            expect(batches).toEqual([])
        })

        it('should handle batch size of 1', () => {
            const items = [1, 2, 3]
            const batches = _batch(1, items)

            expect(batches).toEqual([[1], [2], [3]])
        })

        it('should handle large batch size', () => {
            const items = [1, 2, 3]
            const batches = _batch(100, items)

            expect(batches).toEqual([[1, 2, 3]])
        })

        it('should work with strings', () => {
            const items = ['a', 'b', 'c', 'd', 'e']
            const batches = _batch(2, items)

            expect(batches).toEqual([['a', 'b'], ['c', 'd'], ['e']])
        })

        it('should work with objects', () => {
            const items = [{ id: 1 }, { id: 2 }, { id: 3 }]
            const batches = _batch(2, items)

            expect(batches).toEqual([[{ id: 1 }, { id: 2 }], [{ id: 3 }]])
        })
    })

    describe('_deduplicateInOrder', () => {
        beforeEach(() => {
            // Reset any state if needed
        })

        it('should remove duplicate documents based on hash', () => {
            const doc1 = _HashedDocument.fromDocument(
                new Document({ pageContent: 'test', metadata: {} }),
                'uid1'
            )
            const doc2 = _HashedDocument.fromDocument(
                new Document({ pageContent: 'test', metadata: {} }),
                'uid2'
            )
            const doc3 = _HashedDocument.fromDocument(
                new Document({ pageContent: 'different', metadata: {} }),
                'uid3'
            )

            const result = _deduplicateInOrder([doc1, doc2, doc3])

            expect(result).toHaveLength(2)
            expect(result[0].uid).toBe('uid1')
            expect(result[1].uid).toBe('uid3')
        })

        it('should preserve first occurrence', () => {
            const doc1 = _HashedDocument.fromDocument(
                new Document({ pageContent: 'test', metadata: {} }),
                'first'
            )
            const doc2 = _HashedDocument.fromDocument(
                new Document({ pageContent: 'test', metadata: {} }),
                'second'
            )

            const result = _deduplicateInOrder([doc1, doc2])

            expect(result).toHaveLength(1)
            expect(result[0].uid).toBe('first')
        })

        it('should handle empty array', () => {
            const result = _deduplicateInOrder([])
            expect(result).toEqual([])
        })

        it('should handle single document', () => {
            const doc = _HashedDocument.fromDocument(
                new Document({ pageContent: 'test', metadata: {} }),
                'uid'
            )

            const result = _deduplicateInOrder([doc])

            expect(result).toHaveLength(1)
            expect(result[0]).toBe(doc)
        })

        it('should handle all unique documents', () => {
            const docs = [
                _HashedDocument.fromDocument(new Document({ pageContent: 'one', metadata: {} }), 'uid1'),
                _HashedDocument.fromDocument(new Document({ pageContent: 'two', metadata: {} }), 'uid2'),
                _HashedDocument.fromDocument(new Document({ pageContent: 'three', metadata: {} }), 'uid3')
            ]

            const result = _deduplicateInOrder(docs)

            expect(result).toHaveLength(3)
        })

        it('should handle all duplicate documents', () => {
            const doc1 = _HashedDocument.fromDocument(
                new Document({ pageContent: 'same', metadata: {} }),
                'uid1'
            )
            const doc2 = _HashedDocument.fromDocument(
                new Document({ pageContent: 'same', metadata: {} }),
                'uid2'
            )
            const doc3 = _HashedDocument.fromDocument(
                new Document({ pageContent: 'same', metadata: {} }),
                'uid3'
            )

            const result = _deduplicateInOrder([doc1, doc2, doc3])

            expect(result).toHaveLength(1)
            expect(result[0].uid).toBe('uid1')
        })

        it('should throw error if document has no hash', () => {
            const doc = new _HashedDocument({
                pageContent: 'test',
                metadata: {},
                uid: 'uid'
            })
            // Don't calculate hashes

            expect(() => _deduplicateInOrder([doc])).toThrow('Hashed document does not have a hash')
        })
    })

    describe('_getSourceIdAssigner', () => {
        it('should return null assigner when sourceIdKey is null', () => {
            const assigner = _getSourceIdAssigner(null)
            const doc = new Document({ pageContent: 'test', metadata: { source: 'test.txt' } })

            expect(assigner(doc)).toBeNull()
        })

        it('should extract source from metadata when sourceIdKey is string', () => {
            const assigner = _getSourceIdAssigner('source')
            const doc = new Document({ pageContent: 'test', metadata: { source: 'test.txt' } })

            expect(assigner(doc)).toBe('test.txt')
        })

        it('should handle nested metadata keys', () => {
            const assigner = _getSourceIdAssigner('file')
            const doc = new Document({ pageContent: 'test', metadata: { file: 'document.pdf' } })

            expect(assigner(doc)).toBe('document.pdf')
        })

        it('should use function when sourceIdKey is function', () => {
            const customExtractor = (doc: DocumentInterface) => `custom_${doc.metadata['id']}`
            const assigner = _getSourceIdAssigner(customExtractor)
            const doc = new Document({ pageContent: 'test', metadata: { id: '123' } })

            expect(assigner(doc)).toBe('custom_123')
        })

        it('should handle function that accesses pageContent', () => {
            const contentHasher = (doc: DocumentInterface) => doc.pageContent.substring(0, 10)
            const assigner = _getSourceIdAssigner(contentHasher)
            const doc = new Document({ pageContent: 'this is a long content', metadata: {} })

            expect(assigner(doc)).toBe('this is a ')
        })

        it('should throw error for invalid sourceIdKey type', () => {
            expect(() => _getSourceIdAssigner(123 as any)).toThrow('sourceIdKey should be null, a string or a function')
            expect(() => _getSourceIdAssigner({} as any)).toThrow('sourceIdKey should be null, a string or a function')
            expect(() => _getSourceIdAssigner([] as any)).toThrow('sourceIdKey should be null, a string or a function')
        })

        it('should return undefined for missing metadata key', () => {
            const assigner = _getSourceIdAssigner('nonexistent')
            const doc = new Document({ pageContent: 'test', metadata: { source: 'test.txt' } })

            expect(assigner(doc)).toBeUndefined()
        })
    })

    describe('_isBaseDocumentLoader', () => {
        it('should return true for object with load and loadAndSplit methods', () => {
            const loader = {
                load: () => Promise.resolve([]),
                loadAndSplit: () => Promise.resolve([])
            }

            expect(_isBaseDocumentLoader(loader)).toBe(true)
        })

        it('should return false for object missing load method', () => {
            const notLoader = {
                loadAndSplit: () => Promise.resolve([])
            }

            expect(_isBaseDocumentLoader(notLoader)).toBe(false)
        })

        it('should return false for object missing loadAndSplit method', () => {
            const notLoader = {
                load: () => Promise.resolve([])
            }

            expect(_isBaseDocumentLoader(notLoader)).toBe(false)
        })

        it('should return false for object with non-function load', () => {
            const notLoader = {
                load: 'not a function',
                loadAndSplit: () => Promise.resolve([])
            }

            expect(_isBaseDocumentLoader(notLoader)).toBe(false)
        })

        it('should return false for object with non-function loadAndSplit', () => {
            const notLoader = {
                load: () => Promise.resolve([]),
                loadAndSplit: 'not a function'
            }

            expect(_isBaseDocumentLoader(notLoader)).toBe(false)
        })

        it('should throw for null (bug in implementation)', () => {
            // The implementation has a bug - it doesn't check for null/undefined before using 'in' operator
            expect(() => _isBaseDocumentLoader(null)).toThrow("Cannot use 'in' operator")
        })

        it('should throw for undefined (bug in implementation)', () => {
            // The implementation has a bug - it doesn't check for null/undefined before using 'in' operator
            expect(() => _isBaseDocumentLoader(undefined)).toThrow("Cannot use 'in' operator")
        })

        it('should return false for array of documents', () => {
            const docs = [new Document({ pageContent: 'test', metadata: {} })]
            expect(_isBaseDocumentLoader(docs)).toBe(false)
        })

        it('should return false for plain object', () => {
            expect(_isBaseDocumentLoader({})).toBe(false)
        })

        it('should throw for primitives like strings (bug in implementation)', () => {
            // The implementation has a bug - it doesn't check for object type before using 'in' operator
            expect(() => _isBaseDocumentLoader('not a loader')).toThrow("Cannot use 'in' operator")
        })
    })
})
