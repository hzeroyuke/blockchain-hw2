import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { expect } from "chai";
import { ethers } from "hardhat";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("EasyBet Test", function () {
  async function deployFixture() {
    const [owner, player1, player2] = await ethers.getSigners();

    const EasyBet = await ethers.getContractFactory("EasyBet");
    const easyBet = await EasyBet.deploy();

    return { easyBet, owner, player1, player2 };
  }

  describe("Deployment", function () {
    it("Should return hello world", async function () {
      const { easyBet } = await loadFixture(deployFixture);
      expect(await easyBet.helloworld()).to.equal("hello world");
    });

    it("Should have correct initial state", async function () {
      const { easyBet } = await loadFixture(deployFixture);
      expect(await easyBet.getTotalActivities()).to.equal(0);
    });
  });

  describe("Activity Creation", function () {
    it("Should create activity with prize pool", async function () {
      const { easyBet, owner } = await loadFixture(deployFixture);
      
      const choices = ["Team A", "Team B"];
      const duration = 3600; // 1 hour
      const prizePool = ethers.utils.parseEther("1.0");
      
      await expect(easyBet.createActivity("Test Match", choices, duration, { value: prizePool }))
        .to.emit(easyBet, "ActivityCreated")
        .withArgs(0, owner.address, "Test Match", anyValue);
        
      expect(await easyBet.getTotalActivities()).to.equal(1);
    });
  });

  describe("Betting", function () {
    it("Should allow players to place bets", async function () {
      const { easyBet, player1 } = await loadFixture(deployFixture);
      
      // Create activity
      const choices = ["Team A", "Team B"];
      const duration = 3600;
      const prizePool = ethers.utils.parseEther("1.0");
      
      await easyBet.createActivity("Test Match", choices, duration, { value: prizePool });
      
      // Place bet
      const betAmount = ethers.utils.parseEther("0.1");
      await expect(easyBet.connect(player1).placeBet(0, 0, { value: betAmount }))
        .to.emit(easyBet, "BetPlaced")
        .withArgs(0, player1.address, 0, betAmount, anyValue);
    });
  });
});