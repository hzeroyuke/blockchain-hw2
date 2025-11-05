import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '../contexts/Web3Context';
import './TicketTrading.css';

interface TicketInfo {
  tokenId: number;
  activityId: number;
  choiceIndex: number;
  betAmount: string;
}

interface OrderInfo {
  orderIndex: number;
  tokenId: number;
  seller: string;
  price: string;
  choiceName: string;
}

interface Props {
  activityId: number;
  choices: string[];
}

const TicketTrading: React.FC<Props> = ({ activityId, choices }) => {
  const { account, easyBetContract, ticketContract } = useWeb3();
  const [myTickets, setMyTickets] = useState<TicketInfo[]>([]);
  const [orderBook, setOrderBook] = useState<OrderInfo[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [sellPrice, setSellPrice] = useState<string>('0.01');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (account && ticketContract && easyBetContract) {
      loadMyTickets();
      loadOrderBook();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account, ticketContract, easyBetContract, activityId]);

  const loadMyTickets = async () => {
    if (!ticketContract || !account) return;
    try {
      // Use the new optimized function (after contract redeployment)
      // If contract is updated, uncomment this:
      /*
      const tokenIds = await ticketContract.getTicketsByOwnerAndActivity(account, activityId);
      const tickets: TicketInfo[] = [];

      for (let i = 0; i < tokenIds.length; i++) {
        const tokenId = Number(tokenIds[i]);
        const ticketInfo = await ticketContract.ticketInfo(tokenId);

        tickets.push({
          tokenId: tokenId,
          activityId: Number(ticketInfo[0]),
          choiceIndex: Number(ticketInfo[1]),
          betAmount: ethers.formatEther(ticketInfo[2]),
        });
      }
      */

      // Fallback method (works with current deployed contract)
      const totalSupply = await ticketContract.totalSupply();
      const tickets: TicketInfo[] = [];

      for (let tokenId = 0; tokenId < Number(totalSupply); tokenId++) {
        try {
          const owner = await ticketContract.ownerOf(tokenId);

          if (owner.toLowerCase() === account.toLowerCase()) {
            const ticketInfo = await ticketContract.ticketInfo(tokenId);

            if (Number(ticketInfo[0]) === activityId) {
              tickets.push({
                tokenId: tokenId,
                activityId: Number(ticketInfo[0]),
                choiceIndex: Number(ticketInfo[1]),
                betAmount: ethers.formatEther(ticketInfo[2]),
              });
            }
          }
        } catch (err) {
          // Token might not exist or be burned, skip it
          continue;
        }
      }

      setMyTickets(tickets);
    } catch (error) {
      console.error('Error loading tickets:', error);
    }
  };

  const loadOrderBook = async () => {
    if (!easyBetContract) return;
    try {
      const orders = await easyBetContract.getActiveOrders(activityId);
      const orderList: OrderInfo[] = [];

      for (let i = 0; i < orders[0].length; i++) {
        const tokenId = Number(orders[0][i]);
        const seller = orders[1][i];
        const price = ethers.formatEther(orders[2][i]);

        // Get ticket info to show choice
        const ticketInfo = await ticketContract!.ticketInfo(tokenId);
        const choiceIndex = Number(ticketInfo[1]);

        orderList.push({
          orderIndex: i,
          tokenId,
          seller,
          price,
          choiceName: choices[choiceIndex] || `Choice ${choiceIndex}`,
        });
      }

      setOrderBook(orderList);
    } catch (error) {
      console.error('Error loading order book:', error);
    }
  };

  const handlePlaceOrder = async () => {
    if (!easyBetContract || selectedTicket === null) {
      alert('Please select a ticket to sell');
      return;
    }

    setLoading(true);
    try {
      // First approve the EasyBet contract to transfer the ticket
      const approveTx = await ticketContract!.approve(
        await easyBetContract.getAddress(),
        selectedTicket
      );
      await approveTx.wait();

      // Place the order
      const tx = await easyBetContract.placeOrder(
        activityId,
        selectedTicket,
        ethers.parseEther(sellPrice)
      );
      await tx.wait();

      alert('Ticket listed for sale successfully!');
      setSelectedTicket(null);
      setSellPrice('0.01');
      await loadMyTickets();
      await loadOrderBook();
    } catch (error: any) {
      console.error('Error placing order:', error);
      alert(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleFillOrder = async (orderIndex: number, price: string) => {
    if (!easyBetContract) return;

    setLoading(true);
    try {
      const tx = await easyBetContract.fillOrder(activityId, orderIndex, {
        value: ethers.parseEther(price),
      });
      await tx.wait();

      alert('Ticket purchased successfully!');
      await loadMyTickets();
      await loadOrderBook();
    } catch (error: any) {
      console.error('Error filling order:', error);
      alert(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ticket-trading">
      <h3>🎫 Ticket Trading</h3>

      {/* My Tickets Section */}
      <div className="my-tickets-section">
        <h4>My Tickets</h4>
        {myTickets.length === 0 ? (
          <p className="empty-message">You don't own any tickets for this activity yet.</p>
        ) : (
          <div className="tickets-grid">
            {myTickets.map((ticket) => (
              <div
                key={ticket.tokenId}
                className={`ticket-card ${selectedTicket === ticket.tokenId ? 'selected' : ''}`}
                onClick={() => setSelectedTicket(ticket.tokenId)}
              >
                <div className="ticket-id">Ticket #{ticket.tokenId}</div>
                <div className="ticket-choice">
                  {choices[ticket.choiceIndex] || `Choice ${ticket.choiceIndex}`}
                </div>
                <div className="ticket-amount">Bet: {ticket.betAmount} ETH</div>
                {selectedTicket === ticket.tokenId && (
                  <div className="selected-indicator">✓ Selected</div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Sell Ticket Form */}
        {myTickets.length > 0 && (
          <div className="sell-ticket-form">
            <h4>Sell Selected Ticket</h4>
            <div className="form-group">
              <label>Ticket:</label>
              <select
                value={selectedTicket || ''}
                onChange={(e) => setSelectedTicket(Number(e.target.value))}
              >
                <option value="">Select a ticket</option>
                {myTickets.map((ticket) => (
                  <option key={ticket.tokenId} value={ticket.tokenId}>
                    Ticket #{ticket.tokenId} - {choices[ticket.choiceIndex]} ({ticket.betAmount} ETH)
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Sell Price (ETH):</label>
              <input
                type="number"
                step="0.001"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                placeholder="0.01"
              />
            </div>
            <button
              onClick={handlePlaceOrder}
              disabled={loading || selectedTicket === null}
              className="btn-primary"
            >
              {loading ? '⏳ Listing...' : '📝 List Ticket for Sale'}
            </button>
          </div>
        )}
      </div>

      {/* Order Book Section */}
      <div className="order-book-section">
        <h4>📊 Order Book (Available Tickets)</h4>
        {orderBook.length === 0 ? (
          <p className="empty-message">No tickets listed for sale yet.</p>
        ) : (
          <div className="order-book-table">
            <table>
              <thead>
                <tr>
                  <th>Ticket ID</th>
                  <th>Choice</th>
                  <th>Seller</th>
                  <th>Price (ETH)</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {orderBook.map((order) => (
                  <tr key={order.orderIndex}>
                    <td>#{order.tokenId}</td>
                    <td>
                      <span className="choice-badge">{order.choiceName}</span>
                    </td>
                    <td className="address-cell">
                      {order.seller.substring(0, 6)}...{order.seller.substring(38)}
                    </td>
                    <td className="price-cell">{order.price} ETH</td>
                    <td>
                      {order.seller.toLowerCase() === account?.toLowerCase() ? (
                        <span className="your-order">Your Order</span>
                      ) : (
                        <button
                          onClick={() => handleFillOrder(order.orderIndex, order.price)}
                          disabled={loading}
                          className="btn-buy"
                        >
                          {loading ? '⏳' : '💰 Buy'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="trading-info">
        <p>ℹ️ <strong>How it works:</strong></p>
        <ul>
          <li>Select one of your tickets and set a price to list it for sale</li>
          <li>Other players can buy tickets from the order book</li>
          <li>When you sell a ticket, you receive ETH immediately</li>
          <li>The ticket NFT is transferred to the buyer</li>
        </ul>
      </div>
    </div>
  );
};

export default TicketTrading;
