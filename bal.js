const { Connection, PublicKey, LAMPORTS_PER_SOL } = require('@solana/web3.js');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// RPC URL
const RPC_URL = "https://soft-withered-meme.solana-mainnet.quiknode.pro/f75707e96d2f4ab441c549faf762b442c6772a7f/";
const connection = new Connection(RPC_URL, 'confirmed');

// Directories
const SEED_DIR = "address";    // input folder with address_*.txt
const BALANCE_DIR = "balance"; // output folder
const NONZERO_DIR = "nonzero"; // output folder

// Ensure dirs exist
if (!fs.existsSync(BALANCE_DIR)) fs.mkdirSync(BALANCE_DIR);
if (!fs.existsSync(NONZERO_DIR)) fs.mkdirSync(NONZERO_DIR);

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function readAddressesFromFile(filePath) {
    const addresses = [];
    try {
        const fileStream = fs.createReadStream(filePath);
        const rl = readline.createInterface({
            input: fileStream,
            crlfDelay: Infinity
        });

        for await (const line of rl) {
            const trimmed = line.trim();
            if (trimmed) addresses.push(trimmed);
        }
        return addresses;
    } catch (err) {
        console.error(`❌ Error reading file ${filePath}:`, err);
        return [];
    }
}

async function getSolBalance(address) {
    try {
        const balanceLamports = await connection.getBalance(new PublicKey(address));
        return balanceLamports / LAMPORTS_PER_SOL;
    } catch (err) {
        console.error(`⚠️ Error fetching balance for ${address}:`, err.message);
        return "Error";
    }
}

async function processFile(fileName) {
    const filePath = path.join(SEED_DIR, fileName);
    const fileNumber = fileName.match(/\d+/)?.[0] || "unknown";

    const addresses = await readAddressesFromFile(filePath);
    if (addresses.length === 0) {
        console.log(`⚠️ No addresses found in ${fileName}`);
        return;
    }

    const allResults = [];
    const nonzeroResults = [];

    for (const address of addresses) {
        const balance = await getSolBalance(address);
        console.log(`Checked ${address}: ${balance} SOL`);

        allResults.push(`Address: ${address} -> Balance: ${balance} SOL`);
        if (typeof balance === "number" && balance > 0) {
            nonzeroResults.push(`Address: ${address} -> Balance: ${balance} SOL`);
        }

        await delay(200); // small delay to avoid rate limiting
    }

    // Save results
    const balanceFile = path.join(BALANCE_DIR, `balance_${fileNumber}.txt`);
    fs.writeFileSync(balanceFile, allResults.join("\n"), "utf-8");
    console.log(`✅ Saved all balances to ${balanceFile}`);

    if (nonzeroResults.length > 0) {
        const nonzeroFile = path.join(NONZERO_DIR, `balance_${fileNumber}.txt`);
        fs.writeFileSync(nonzeroFile, nonzeroResults.join("\n"), "utf-8");
        console.log(`✅ Saved nonzero balances to ${nonzeroFile}`);
    } else {
        console.log(`⚠️ No nonzero balances in ${fileName}`);
    }
}

async function main() {
    console.log("🚀 Starting Solana bulk balance checker...\n");

    const files = fs.readdirSync(SEED_DIR).filter(f => f.startsWith("address_") && f.endsWith(".txt"));
    if (files.length === 0) {
        console.error("❌ No address_*.txt files found in address/ directory.");
        process.exit(1);
    }

    for (const file of files) {
        console.log(`\n📂 Processing file: ${file}`);
        await processFile(file);
    }

    console.log("\n🎉 Done! All balances processed.");
}

main().catch(console.error);
