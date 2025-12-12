import { INodeParams, INodeCredential } from '../src/Interface'

class UnbluApiCredential implements INodeCredential {
    label: string
    name: string
    version: number
    description: string
    inputs: INodeParams[]

    constructor() {
        this.label = 'Unblu API'
        this.name = 'unbluApi'
        this.version = 1.0
        this.description =
            'Refer to <a target="_blank" href="https://www.unblu.com/en/docs/latest/knowledge-base/configuration/basics/apikeys.html">official guide</a> on how to get API keys from Unblu'
        this.inputs = [
            {
                label: 'Base URL',
                name: 'unbluBaseUrl',
                type: 'string',
                placeholder: 'https://unblu.example.com/app',
                description: 'Your Unblu server base URL (e.g., https://unblu.example.com/app)'
            },
            {
                label: 'API Secret',
                name: 'unbluApiSecret',
                type: 'password',
                description: 'Your Unblu API secret key (used as Bearer token)'
            }
        ]
    }
}

module.exports = { credClass: UnbluApiCredential }
