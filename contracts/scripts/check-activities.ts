import { ethers } from "hardhat";

async function main() {
  const easyBetAddress = '0x5FbDB2315678afecb367f032d93F642f64180aa3';

  const EasyBet = await ethers.getContractAt("EasyBet", easyBetAddress);

  const totalActivities = await EasyBet.getTotalActivities();
  console.log(`Total activities: ${totalActivities}\n`);

  for (let i = 0; i < totalActivities; i++) {
    console.log(`Activity ${i}:`);
    const activity = await EasyBet.getActivity(i);

    const currentTime = Math.floor(Date.now() / 1000);
    const endTime = Number(activity[4]);
    const timeLeft = endTime - currentTime;

    console.log(`  Title: ${activity[1]}`);
    console.log(`  Creator: ${activity[0]}`);
    console.log(`  Choices: ${activity[2].join(', ')}`);
    console.log(`  Prize Pool: ${ethers.formatEther(activity[3])} ETH`);
    console.log(`  Status: ${['Active', 'Finished', 'Cancelled'][activity[5]]}`);
    console.log(`  End Time: ${new Date(endTime * 1000).toLocaleString()}`);
    console.log(`  Current Time: ${new Date(currentTime * 1000).toLocaleString()}`);
    console.log(`  Time Left: ${timeLeft > 0 ? Math.floor(timeLeft / 60) + ' minutes' : 'EXPIRED'}`);
    console.log(`  Result Set: ${activity[7]}`);
    console.log(`  Winning Choice: ${activity[6]}`);
    console.log('');
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
