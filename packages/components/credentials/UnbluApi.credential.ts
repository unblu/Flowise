import { INodeParams, INodeCredential } from '../src/Interface'

class UnbluApiCredential implements INodeCredential {
    label: string
    name: string
    version: number
    description: string
    inputs: INodeParams[]

    constructor() {
        this.label = 'Unblu API Secret'
        this.name = 'unbluApi'
        this.version = 1.0
        this.description = 'Unblu API secret key for authentication'
        this.inputs = [
            {
                label: 'API Secret',
                name: 'unbluApiSecret',
                type: 'password',
                description: 'Your Unblu API secret key'
            }
        ]
    }
}

module.exports = { credClass: UnbluApiCredential }
