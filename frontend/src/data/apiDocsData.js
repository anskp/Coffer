export const API_DOCS_DATA = {
  overview: {
    id: 'api-overview',
    title: 'Coffer API Overview',
    description:
      'REST API reference for Coffer custody, MPC vaults, transactions, and workspace management.',
    baseUrl: '/api/v1',
    sections: [],
  },
  sections: [
    {
      id: 'getting-started',
      title: 'Getting Started',
      items: [
        {
          id: 'authentication',
          title: 'Authentication',
          description: 'Authenticate requests using API keys or bearer tokens.',
        },
      ],
    },
    {
      id: 'wallets',
      title: 'Wallets & Vaults',
      categories: [
        {
          id: 'vault-accounts',
          title: 'Vault Accounts',
          endpoints: [
            {
              id: 'list-vaults',
              title: 'List Vault Accounts',
              method: 'GET',
              path: '/v1/vault/accounts',
              description: 'Retrieve all vault accounts in your workspace.',
              parameters: [],
              responses: { 200: { accounts: [] } },
            },
          ],
        },
      ],
    },
    {
      id: 'transactions',
      title: 'Transactions',
      categories: [
        {
          id: 'tx-operations',
          title: 'Transaction Operations',
          endpoints: [
            {
              id: 'list-transactions',
              title: 'List Transactions',
              method: 'GET',
              path: '/v1/transactions',
              description: 'List recent transactions across vaults.',
              parameters: [],
              responses: { 200: { transactions: [] } },
            },
            {
              id: 'get-transaction',
              title: 'Get Transaction',
              method: 'GET',
              path: '/v1/transactions/{txId}',
              description: 'Fetch details for a specific transaction.',
              parameters: [],
              responses: { 200: { id: 'tx_123', status: 'COMPLETED' } },
            },
            {
              id: 'create-transaction',
              title: 'Create Transaction',
              method: 'POST',
              path: '/v1/transactions',
              description: 'Submit a new MPC-signed transaction.',
              parameters: [],
              responses: { 201: { id: 'tx_123', status: 'SUBMITTED' } },
            },
          ],
        },
      ],
    },
  ],
};

export const GUIDES_DATA = {
  sections: [
    {
      id: 'quickstart',
      title: 'Quickstart',
      items: [
        {
          id: 'quickstart-intro',
          title: 'Introduction to Coffer',
          description: 'Get started with Coffer custody vaults and MPC signing.',
          content: 'Configure your workspace API key and create your first vault account.',
        },
      ],
    },
  ],
};

export const SDKS_DATA = {
  sdks: [
    {
      id: 'coffer-js',
      name: 'Coffer JavaScript SDK',
      version: 'v1.0.0',
      language: 'TypeScript / JS',
      package: '@coffer/sdk',
      description: 'Official TypeScript and JavaScript SDK for the Coffer API.',
      install: 'pnpm add @coffer/sdk',
      snippet: `import { CofferClient } from '@coffer/sdk';\nconst client = new CofferClient({ apiKey: process.env.COFFER_API_KEY });`,
    },
  ],
};

export const CHANGELOG_DATA = [
  {
    version: 'v1.0.0',
    title: 'Initial Release',
    date: '2026-01-01',
    highlights: [
      'Initial Coffer custody platform release',
      'MPC vault accounts and transaction signing',
    ],
  },
];
