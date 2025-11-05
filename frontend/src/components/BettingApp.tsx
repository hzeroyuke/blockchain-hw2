import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '../contexts/Web3Context';
import TicketTrading from './TicketTrading';
import './BettingApp.css';

interface Activity {
  id: number;
  creator: string;
  title: string;
  choices: string[];
  totalPrizePool: string;
  endTimestamp: number;
  status: number;
  winningChoice: number;
  resultSet: boolean;
}

const BettingApp: React.FC = () => {
  const { account, easyBetContract, tokenContract, connectWallet, isConnected } = useWeb3();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [userBalance, setUserBalance] = useState<string>('0');
  const [tokenBalance, setTokenBalance] = useState<string>('0');

  // Create Activity Form
  const [newTitle, setNewTitle] = useState('');
  const [newChoices, setNewChoices] = useState('');
  const [newDuration, setNewDuration] = useState('3600');
  const [newPrize, setNewPrize] = useState('0.1');

  // Betting Form
  const [selectedActivity, setSelectedActivity] = useState<number | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<number>(0);
  const [betAmount, setBetAmount] = useState('0.01');
  const [useToken, setUseToken] = useState(false);

  useEffect(() => {
    if (isConnected && easyBetContract) {
      loadActivities();
      loadBalances();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, easyBetContract]);

  const loadActivities = async () => {
    if (!easyBetContract) return;
    try {
      const total = await easyBetContract.getTotalActivities();
      const acts: Activity[] = [];

      for (let i = 0; i < total; i++) {
        const activity = await easyBetContract.getActivity(i);
        acts.push({
          id: i,
          creator: activity[0],
          title: activity[1],
          choices: activity[2],
          totalPrizePool: ethers.formatEther(activity[3]),
          endTimestamp: Number(activity[4]),
          status: Number(activity[5]), // Convert BigInt to Number
          winningChoice: Number(activity[6]),
          resultSet: activity[7],
        });
      }
      setActivities(acts);
    } catch (error) {
      console.error('Error loading activities:', error);
    }
  };

  const loadBalances = async () => {
    if (!easyBetContract || !tokenContract || !account) return;
    try {
      const balance = await easyBetContract.userBalances(account);
      setUserBalance(ethers.formatEther(balance));

      const tokenBal = await tokenContract.balanceOf(account);
      setTokenBalance(ethers.formatEther(tokenBal));
    } catch (error) {
      console.error('Error loading balances:', error);
    }
  };

  const handleCreateActivity = async () => {
    if (!easyBetContract) return;
    try {
      const choices = newChoices.split(',').map((c) => c.trim());
      const tx = await easyBetContract.createActivity(
        newTitle,
        choices,
        parseInt(newDuration),
        { value: ethers.parseEther(newPrize) }
      );
      await tx.wait();
      alert('Activity created successfully!');
      loadActivities();
      setNewTitle('');
      setNewChoices('');
      setNewDuration('3600');
      setNewPrize('0.1');
    } catch (error: any) {
      console.error('Error creating activity:', error);
      alert(`Error: ${error.message}`);
    }
  };

  const handlePlaceBet = async () => {
    if (!easyBetContract || selectedActivity === null) return;
    try {
      let tx;
      if (useToken) {
        // First approve tokens
        const amount = ethers.parseEther(betAmount);
        const approveTx = await tokenContract!.approve(
          await easyBetContract.getAddress(),
          amount
        );
        await approveTx.wait();

        tx = await easyBetContract.placeBetWithTokens(
          selectedActivity,
          selectedChoice,
          amount
        );
      } else {
        tx = await easyBetContract.placeBet(selectedActivity, selectedChoice, {
          value: ethers.parseEther(betAmount),
        });
      }
      await tx.wait();
      alert('Bet placed successfully!');
      loadActivities();
      loadBalances();
    } catch (error: any) {
      console.error('Error placing bet:', error);
      alert(`Error: ${error.message}`);
    }
  };

  const handleSetResult = async (activityId: number, winningChoice: number) => {
    if (!easyBetContract) return;
    try {
      const tx = await easyBetContract.setResult(activityId, winningChoice);
      await tx.wait();
      alert('Result set successfully!');
      loadActivities();
      loadBalances();
    } catch (error: any) {
      console.error('Error setting result:', error);
      alert(`Error: ${error.message}`);
    }
  };

  const handleWithdraw = async () => {
    if (!easyBetContract) return;
    try {
      const tx = await easyBetContract.withdraw();
      await tx.wait();
      alert('Withdrawal successful!');
      loadBalances();
    } catch (error: any) {
      console.error('Error withdrawing:', error);
      alert(`Error: ${error.message}`);
    }
  };

  const handleClaimTokens = async () => {
    if (!tokenContract) {
      console.error('Token contract not initialized');
      alert('Token contract not initialized');
      return;
    }
    try {
      console.log('Token contract address:', await tokenContract.getAddress());
      console.log('Calling faucet function...');
      const tx = await tokenContract.faucet();
      console.log('Transaction sent:', tx.hash);
      await tx.wait();
      alert('Tokens claimed successfully!');
      loadBalances();
    } catch (error: any) {
      console.error('Error claiming tokens:', error);
      alert(`Error: ${error.message}`);
    }
  };

  if (!isConnected) {
    return (
      <div className="container">
        <h1>EasyBet - Decentralized Betting Platform</h1>
        <button onClick={connectWallet} className="btn-primary">
          Connect Wallet
        </button>
      </div>
    );
  }

  return (
    <div className="container">
      <header>
        <h1>EasyBet Platform</h1>
        <div className="account-info">
          <p>Account: {account}</p>
          <p>Winnings Balance: {userBalance} ETH</p>
          <p>Token Balance: {tokenBalance} BTK</p>
          <button onClick={handleWithdraw} className="btn-secondary">
            Withdraw Winnings
          </button>
          <button onClick={handleClaimTokens} className="btn-secondary">
            Claim Tokens (Faucet)
          </button>
        </div>
      </header>

      <section className="create-activity">
        <h2>Create New Activity</h2>
        <input
          type="text"
          placeholder="Title (e.g., NBA MVP 2025)"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
        />
        <input
          type="text"
          placeholder="Choices (comma-separated, e.g., LeBron,Curry,Durant)"
          value={newChoices}
          onChange={(e) => setNewChoices(e.target.value)}
        />
        <input
          type="number"
          placeholder="Duration (seconds)"
          value={newDuration}
          onChange={(e) => setNewDuration(e.target.value)}
        />
        <input
          type="number"
          step="0.01"
          placeholder="Prize Pool (ETH)"
          value={newPrize}
          onChange={(e) => setNewPrize(e.target.value)}
        />
        <button onClick={handleCreateActivity} className="btn-primary">
          Create Activity
        </button>
      </section>

      <section className="activities">
        <h2>Active Betting Activities</h2>
        {activities.map((activity) => (
          <div key={activity.id} className="activity-card">
            <h3>{activity.title}</h3>
            <p>Prize Pool: {activity.totalPrizePool} ETH</p>
            <p>
              Status: <strong style={{
                color: activity.status === 0 ? 'green' : activity.status === 1 ? 'blue' : 'red'
              }}>
                {['Active ✅', 'Finished 🏁', 'Cancelled ❌'][activity.status]}
              </strong>
            </p>
            <p>
              End Time: {new Date(activity.endTimestamp * 1000).toLocaleString()}
            </p>
            <p>
              Time Remaining: {
                activity.endTimestamp * 1000 > Date.now()
                  ? `${Math.floor((activity.endTimestamp * 1000 - Date.now()) / 60000)} minutes`
                  : 'EXPIRED'
              }
            </p>
            <p style={{ fontSize: '12px', color: '#666' }}>
              Activity ID: {activity.id} | Status Code: {activity.status} | Type: {typeof activity.status} | Strict Check: {(activity.status === 0).toString()}
            </p>

            <div className="choices">
              <h4>Choices:</h4>
              {activity.choices.map((choice, idx) => (
                <div key={idx} className="choice">
                  <span>{choice}</span>
                  {activity.resultSet && activity.winningChoice === idx && (
                    <span className="winner"> 🏆 WINNER</span>
                  )}
                </div>
              ))}
            </div>

            {activity.status === 0 ? (
              <div className="betting-form" style={{ border: '2px solid #4CAF50', padding: '15px', marginTop: '10px', backgroundColor: '#f9f9f9' }}>
                <h4>📝 Place Your Bet</h4>
                <div style={{ marginBottom: '10px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Select Choice:</label>
                  <select
                    value={selectedChoice}
                    onChange={(e) => setSelectedChoice(Number(e.target.value))}
                    style={{ width: '100%', padding: '8px', marginBottom: '10px' }}
                  >
                    {activity.choices.map((choice, idx) => (
                      <option key={idx} value={idx}>
                        {choice}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ marginBottom: '10px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                    Bet Amount {useToken ? '(BTK)' : '(ETH)'}:
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={useToken ? "Amount in BTK" : "Amount in ETH"}
                    value={betAmount}
                    onChange={(e) => setBetAmount(e.target.value)}
                    style={{ width: '100%', padding: '8px' }}
                  />
                </div>
                <div style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={useToken}
                      onChange={(e) => setUseToken(e.target.checked)}
                      style={{ marginRight: '8px' }}
                    />
                    <span>Use BTK Tokens instead of ETH</span>
                  </label>
                </div>
                <button
                  onClick={() => {
                    setSelectedActivity(activity.id);
                    handlePlaceBet();
                  }}
                  className="btn-primary"
                  style={{ width: '100%', padding: '12px', fontSize: '16px', fontWeight: 'bold' }}
                >
                  🎲 Place Bet
                </button>
              </div>
            ) : (
              <div style={{ padding: '10px', backgroundColor: '#ffebee', border: '1px solid #f44336', marginTop: '10px' }}>
                <p style={{ margin: 0, color: '#d32f2f' }}>
                  ⚠️ This activity is {activity.status === 1 ? 'Finished' : 'Cancelled'}. Betting is closed.
                </p>
              </div>
            )}

            {activity.status === 0 && activity.creator.toLowerCase() === account?.toLowerCase() && (
              <div className="admin-controls">
                <h4>Set Result (Creator Only)</h4>
                <select
                  onChange={(e) =>
                    handleSetResult(activity.id, Number(e.target.value))
                  }
                >
                  <option value="">Select Winner</option>
                  {activity.choices.map((choice, idx) => (
                    <option key={idx} value={idx}>
                      {choice}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Ticket Trading Section */}
            <TicketTrading activityId={activity.id} choices={activity.choices} />
          </div>
        ))}
      </section>
    </div>
  );
};

export default BettingApp;
