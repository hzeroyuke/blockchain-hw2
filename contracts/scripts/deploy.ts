import { ethers } from "hardhat";

async function main() {
  console.log("Deploying EasyBet contract...");

  const EasyBet = await ethers.getContractFactory("EasyBet");
  const easyBet = await EasyBet.deploy();

  await easyBet.deployed();

  const easyBetAddress = easyBet.address;
  console.log(`EasyBet deployed to: ${easyBetAddress}`);

  // Get deployed sub-contracts
  const bettingTicketAddress = await easyBet.bettingTicket();
  const bettingTokenAddress = await easyBet.bettingToken();

  console.log(`BettingTicket deployed to: ${bettingTicketAddress}`);
  console.log(`BettingToken deployed to: ${bettingTokenAddress}`);

  console.log("\nDeployment Summary:");
  console.log("===================");
  console.log(`EasyBet: ${easyBetAddress}`);
  console.log(`BettingTicket: ${bettingTicketAddress}`);
  console.log(`BettingToken: ${bettingTokenAddress}`);
  console.log("\nSave these addresses for frontend configuration!");
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});