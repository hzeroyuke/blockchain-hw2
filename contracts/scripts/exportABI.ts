import fs from 'fs';
import path from 'path';

async function main() {
  const frontendDir = path.join(__dirname, '../../frontend/src/contracts');

  // Ensure directory exists
  if (!fs.existsSync(frontendDir)) {
    fs.mkdirSync(frontendDir, { recursive: true });
  }

  // Copy ABIs
  const contracts = ['EasyBet', 'BettingTicket', 'BettingToken'];

  for (const contractName of contracts) {
    const artifactPath = path.join(
      __dirname,
      `../artifacts/contracts/${contractName}.sol/${contractName}.json`
    );

    const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
    const abi = artifact.abi;

    const outputPath = path.join(frontendDir, `${contractName}.json`);
    fs.writeFileSync(outputPath, JSON.stringify(abi, null, 2));

    console.log(`Exported ${contractName} ABI to ${outputPath}`);
  }

  console.log('\nABI export complete!');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
