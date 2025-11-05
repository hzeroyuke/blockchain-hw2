import { ethers } from "hardhat";

async function main() {
  // 从前端配置读取地址
  const addresses = {
    EasyBet: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
    BettingTicket: '0xa16E02E87b7454126E5E10d957A927A7F5B5d2be',
    BettingToken: '0xB7A5bd0345EF1Cc5E66bf61BdeC17D2461fBd968'
  };

  console.log("Verifying deployment...\n");

  const provider = ethers.provider;

  // 检查每个地址的代码
  for (const [name, address] of Object.entries(addresses)) {
    console.log(`${name}: ${address}`);
    const code = await provider.getCode(address);
    console.log(`  Code length: ${code.length} bytes`);
    console.log(`  Has contract: ${code !== '0x' ? '✅ YES' : '❌ NO'}`);

    if (code === '0x') {
      console.log(`  ⚠️  WARNING: No contract code at this address!\n`);
    } else {
      console.log(`  ✅ Contract deployed successfully\n`);
    }
  }

  // 如果 EasyBet 有代码，尝试调用函数
  const easyBetCode = await provider.getCode(addresses.EasyBet);
  if (easyBetCode !== '0x') {
    console.log("Testing EasyBet contract calls...");
    const EasyBet = await ethers.getContractAt("EasyBet", addresses.EasyBet);

    try {
      const totalActivities = await EasyBet.getTotalActivities();
      console.log(`✅ getTotalActivities(): ${totalActivities}`);

      const helloworld = await EasyBet.helloworld();
      console.log(`✅ helloworld(): ${helloworld}`);

      const bettingTicket = await EasyBet.bettingTicket();
      console.log(`✅ bettingTicket address: ${bettingTicket}`);

      const bettingToken = await EasyBet.bettingToken();
      console.log(`✅ bettingToken address: ${bettingToken}`);
    } catch (error: any) {
      console.error(`❌ Error calling contract:`, error.message);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
