/**
 * @file seed_nfts_and_whitelist.js
 * @description Seeds authentic institutional NFTs and Whitelisted Wallets for active tenant.
 */

import { prisma } from '../src/db.js';

async function seed() {
  console.log('--- Starting Seed for NFTs & Whitelisted Addresses ---');

  const tenant = await prisma.tenant.findFirst({ where: { name: 'anas' } });
  if (!tenant) throw new Error('Tenant anas not found');
  const tenantId = tenant.id;

  const vaults = await prisma.vaultAccount.findMany({
    where: { tenantId },
    include: { wallets: { include: { addresses: true } } },
  });

  if (vaults.length === 0) throw new Error('No vaults found for tenant anas');

  const vPrimary = vaults.find((v) => v.name.toLowerCase().includes('primary')) || vaults[0];
  const vMyVault = vaults.find((v) => v.name.toLowerCase().includes('my vault')) || vaults[1] || vaults[0];
  const vSecondary = vaults.find((v) => v.name.toLowerCase().includes('secondary')) || vaults[2] || vaults[0];

  const primaryEthAddr = vPrimary.wallets.find((w) => w.assetId === 'ETH')?.addresses?.[0]?.address || '0x888CAb8eBfEd8e2A62F7C35D550aEea964cd5375';
  const myVaultEthAddr = vMyVault.wallets.find((w) => w.assetId === 'ETH')?.addresses?.[0]?.address || '0x97F360B6343504E39B1EF46ADdc61dFeca382087';
  const secondaryEthAddr = vSecondary.wallets.find((w) => w.assetId === 'ETH')?.addresses?.[0]?.address || '0x004daB57BBa55688804B77a1F2DaF73F55e14983';
  const primarySolAddr = vPrimary.wallets.find((w) => w.assetId === 'SOL')?.addresses?.[0]?.address || '6WeEeZi48YZGHmRZZ6gPxb388YGAKSKnCy1vMcuTgoad';

  console.log(`Using vaults: Primary=${vPrimary.name}, MyVault=${vMyVault.name}, Secondary=${vSecondary.name}`);

  // 1. Seed NFTs
  const nftsToCreate = [
    {
      name: 'CryptoPunk #4821',
      collection: 'CryptoPunks',
      tokenStandard: 'ERC-721',
      tokenId: '#4821',
      contractAddress: '0xb47e3cd837dDF8e4c57F05d70Ab865de6e193BBB',
      chain: 'Ethereum',
      vaultAccountId: vPrimary.id,
      ownerAddress: primaryEthAddr,
      floorPriceNative: 48.5,
      floorPriceSymbol: 'ETH',
      floorPriceUsd: 158400.0,
      status: 'ACTIVE',
      imageUrl: '/icons/cryptopunk.png',
      traits: [
        { label: 'Background', value: 'Punk Blue', rarity: 'Top 4%' },
        { label: 'Rarity Rank', value: '#412 / 10,000', rarity: 'Legendary' },
        { label: 'Edition', value: '1 of 1 Genesis', rarity: 'Mythic' },
        { label: 'Verification', value: 'On-Chain Verified', rarity: '100%' },
      ],
      provenance: [
        { event: 'MPC Vault Custody Deposit', detail: `Received into ${vPrimary.name}`, date: '12 Oct 2026' },
        { event: 'Institutional OTC Acquisition', detail: 'Settled via 3-of-5 MPC Escrow', date: '11 Oct 2026' },
      ],
    },
    {
      name: 'Bored Ape #7194',
      collection: 'BAYC',
      tokenStandard: 'ERC-721',
      tokenId: '#7194',
      contractAddress: '0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D',
      chain: 'Ethereum',
      vaultAccountId: vPrimary.id,
      ownerAddress: primaryEthAddr,
      floorPriceNative: 14.2,
      floorPriceSymbol: 'ETH',
      floorPriceUsd: 46380.0,
      status: 'ACTIVE',
      imageUrl: '/icons/bayc.png',
      traits: [
        { label: 'Background', value: 'Army Green', rarity: 'Top 11%' },
        { label: 'Rarity Rank', value: '#1,108 / 10,000', rarity: 'Rare' },
        { label: 'Edition', value: '1 of 1', rarity: 'Unique' },
        { label: 'Verification', value: 'Yuga Verified', rarity: '100%' },
      ],
      provenance: [
        { event: 'Internal Vault Rebalance', detail: `Moved from ${vMyVault.name} to ${vPrimary.name}`, date: '04 Nov 2026' },
        { event: 'Custody Ingestion', detail: 'Hardware key verified', date: '18 Aug 2026' },
      ],
    },
    {
      name: 'Pudgy Penguin #3012',
      collection: 'Pudgy Penguins',
      tokenStandard: 'ERC-721',
      tokenId: '#3012',
      contractAddress: '0xBd3531dA5CF5857e7CfAA92426877b022e612cf8',
      chain: 'Ethereum',
      vaultAccountId: vMyVault.id,
      ownerAddress: myVaultEthAddr,
      floorPriceNative: 11.8,
      floorPriceSymbol: 'ETH',
      floorPriceUsd: 38540.0,
      status: 'ACTIVE',
      imageUrl: '/icons/pudgy.png',
      traits: [
        { label: 'Background', value: 'Polar Sky', rarity: 'Top 8%' },
        { label: 'Rarity Rank', value: '#689 / 8,888', rarity: 'Epic' },
        { label: 'Edition', value: '1 of 1', rarity: 'Unique' },
        { label: 'Verification', value: 'Igloo Verified', rarity: '100%' },
      ],
      provenance: [
        { event: 'Cold Storage Lock', detail: `Transferred to ${vMyVault.name}`, date: '29 Sep 2026' },
      ],
    },
    {
      name: 'Mad Lad #8841',
      collection: 'Mad Lads',
      tokenStandard: 'SPL',
      tokenId: '#8841',
      contractAddress: 'J1S9H3Q52KaRfdJbvWuz1WHztUBUesbsKFa',
      chain: 'Solana',
      vaultAccountId: vPrimary.id,
      ownerAddress: primarySolAddr,
      floorPriceNative: 122.0,
      floorPriceSymbol: 'SOL',
      floorPriceUsd: 21960.0,
      status: 'ACTIVE',
      imageUrl: '/icons/madlads.png',
      traits: [
        { label: 'Background', value: 'Sunset Gold', rarity: 'Top 5%' },
        { label: 'Rarity Rank', value: '#241 / 10,000', rarity: 'Legendary' },
        { label: 'Edition', value: '1 of 1', rarity: 'Unique' },
        { label: 'Verification', value: 'Backpack xNFT', rarity: '100%' },
      ],
      provenance: [
        { event: 'Solana MPC Vault Staking Ingest', detail: `Received into ${vPrimary.name}`, date: '19 Oct 2026' },
      ],
    },
    {
      name: 'Fidenza #724',
      collection: 'Art Blocks Curated',
      tokenStandard: 'ERC-721',
      tokenId: '#724',
      contractAddress: '0xa7d8d9ef8D8Ce8992Df33D8b8CF4Aebabd5bD270',
      chain: 'Ethereum',
      vaultAccountId: vSecondary.id,
      ownerAddress: secondaryEthAddr,
      floorPriceNative: 32.0,
      floorPriceSymbol: 'ETH',
      floorPriceUsd: 104500.0,
      status: 'ACTIVE',
      imageUrl: '/icons/fidenza.png',
      traits: [
        { label: 'Pattern', value: 'Curved Turbulence', rarity: 'Top 2%' },
        { label: 'Palette', value: 'Cool Neutral', rarity: 'Top 6%' },
        { label: 'Density', value: 'Super High', rarity: 'Rare' },
        { label: 'Verification', value: 'Art Blocks Curated', rarity: '100%' },
      ],
      provenance: [
        { event: 'Long-Term Custody Cold Seal', detail: `Moved to ${vSecondary.name}`, date: '01 Nov 2026' },
      ],
    },
    {
      name: 'DeGod #4012',
      collection: 'DeGods',
      tokenStandard: 'SPL',
      tokenId: '#4012',
      contractAddress: '6Xpha9uMcku4G86H7J9K81yKBU67V9Yx11',
      chain: 'Solana',
      vaultAccountId: vPrimary.id,
      ownerAddress: primarySolAddr,
      floorPriceNative: 38.0,
      floorPriceSymbol: 'SOL',
      floorPriceUsd: 6840.0,
      status: 'ACTIVE',
      imageUrl: '/icons/degods.png',
      traits: [
        { label: 'Background', value: 'Crimson Fog', rarity: 'Top 14%' },
        { label: 'Skin', value: 'Dead Silver', rarity: 'Top 7%' },
        { label: 'Edition', value: '1 of 1', rarity: 'Unique' },
        { label: 'Verification', value: 'DeGods DAO', rarity: '100%' },
      ],
      provenance: [
        { event: 'Solana Ecosystem Liquidity Sweep', detail: `Received into ${vPrimary.name}`, date: '22 Oct 2026' },
      ],
    },
  ];

  for (const nft of nftsToCreate) {
    const existing = await prisma.nftAsset.findFirst({
      where: {
        tenantId,
        chain: nft.chain,
        contractAddress: nft.contractAddress,
        tokenId: nft.tokenId,
      },
    });

    if (!existing) {
      await prisma.nftAsset.create({
        data: {
          tenantId,
          ...nft,
        },
      });
      console.log(`+ Created NFT: ${nft.name}`);
    } else {
      console.log(`= NFT already exists: ${nft.name}`);
    }
  }

  // 2. Seed Whitelisted Wallets
  const whitelistedWalletsToCreate = [
    {
      name: 'Coinbase Prime Settlement',
      entityType: 'External Wallet',
      source: 'UI',
      beneficiary: 'Coinbase Custody Trust Company, LLC',
      vasp: 'Coinbase Prime',
      country: 'United States',
      assets: [
        { assetId: 'ETH', address: '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3', tag: null },
        { assetId: 'SOL', address: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d', tag: null },
      ],
    },
    {
      name: 'Jump Trading Market Making',
      entityType: 'External Wallet',
      source: 'API',
      apiKeyName: 'whitelisting-automation-service',
      beneficiary: 'Jump Liquidity EU B.V.',
      vasp: 'Jump Trading LLC',
      country: 'Netherlands',
      assets: [
        { assetId: 'ETH', address: '0x5E325eDA8064b456f4781070C0738d849c824258', tag: null },
        { assetId: 'POLYGON', address: '0xbDA5747bFD65F08deb54cb465eB87D40e51B197E', tag: null },
        { assetId: 'SOL', address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', tag: null },
      ],
    },
    {
      name: 'Corporate Cold Custody EOA',
      entityType: 'Internal Wallet',
      source: 'UI',
      beneficiary: 'Coffer Treasury Internal SPV',
      vasp: 'Self-Custody Cold Signer',
      country: 'Switzerland',
      assets: [
        { assetId: 'ETH', address: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC', tag: null },
        { assetId: 'BTC', address: 'bc1q9vza2e8x573nczrlzms0wvx3gsqjx7vavgkx0l', tag: null },
      ],
    },
    {
      name: 'Uniswap v3 Router Contract',
      entityType: 'Contract',
      source: 'UI',
      beneficiary: 'Uniswap Labs Foundation',
      vasp: 'Decentralized Protocol',
      country: 'Global Smart Contract',
      assets: [
        { assetId: 'ETH', address: '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45', tag: 'Universal Router v1.2' },
        { assetId: 'BASE', address: '0x2626664c2603336E57B271c5C0b26F421741e481', tag: 'SwapRouter02' },
      ],
    },
    {
      name: 'Aave v3 Pool Contract',
      entityType: 'Contract',
      source: 'API',
      apiKeyName: 'prod-treasury-bot',
      beneficiary: 'Aave Governance DAO',
      vasp: 'Decentralized Liquidity Pool',
      country: 'Global Smart Contract',
      assets: [
        { assetId: 'ETH', address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2', tag: 'Pool Proxy' },
        { assetId: 'POLYGON', address: '0x794a61358D6845594F94dc1DB02A252b5b4814aD', tag: 'Aave Pool V3' },
      ],
    },
    {
      name: 'OTC Desk Settlement #04',
      entityType: 'External Wallet',
      source: 'UI',
      beneficiary: 'Wintermute Trading Ltd',
      vasp: 'Wintermute OTC',
      country: 'United Kingdom',
      assets: [
        { assetId: 'BTC', address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', tag: null },
        { assetId: 'TRON', address: 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL', tag: null },
      ],
    },
  ];

  for (const item of whitelistedWalletsToCreate) {
    let wallet = await prisma.externalWallet.findFirst({
      where: { tenantId, name: item.name },
      include: { assets: true },
    });

    if (!wallet) {
      wallet = await prisma.externalWallet.create({
        data: {
          tenantId,
          name: item.name,
          entityType: item.entityType,
          source: item.source,
          apiKeyName: item.apiKeyName || null,
          beneficiary: item.beneficiary,
          vasp: item.vasp,
          country: item.country,
        },
        include: { assets: true },
      });
      console.log(`+ Created Whitelist Container: ${item.name}`);
    } else {
      console.log(`= Whitelist Container exists: ${item.name}`);
    }

    for (const a of item.assets) {
      const existingAsset = wallet.assets.find((x) => x.assetId === a.assetId && x.address === a.address);
      if (!existingAsset) {
        await prisma.externalWalletAsset.create({
          data: {
            externalWalletId: wallet.id,
            assetId: a.assetId,
            address: a.address,
            tag: a.tag || null,
            status: 'APPROVED',
          },
        });
        console.log(`  + Added asset ${a.assetId}: ${a.address}`);
      }
    }
  }

  console.log('--- Seeding Completed Successfully! ---');
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  });

