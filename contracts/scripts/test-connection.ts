import { ethers } from "hardhat";

async function main() {
  console.log("Testing connection to Hardhat node...");

  try {
    const [deployer] = await ethers.getSigners();
    console.log("Deployer address:", deployer.address);

    const balance = await deployer.getBalance();
    console.log("Deployer balance:", ethers.utils.formatEther(balance), "ETH");

    const blockNumber = await deployer.provider.getBlockNumber();
    console.log("Current block number:", blockNumber);

    console.log("✅ Connection successful!");
  } catch (error) {
    console.error("❌ Connection failed:", error);
    throw error;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
