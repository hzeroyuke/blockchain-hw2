// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./BettingTicket.sol";
import "./BettingToken.sol";

contract EasyBet is Ownable {
    
    enum ActivityStatus { Active, Finished, Cancelled }
    
    struct Activity {
        address creator;
        string title;
        string[] choices;
        uint256 totalPrizePool;
        uint256 endTimestamp;
        ActivityStatus status;
        uint256 winningChoice;
        bool resultSet;
        mapping(uint256 => uint256) choiceBetAmounts;
        mapping(uint256 => uint256[]) choiceTickets;
    }
    
    struct OrderBookEntry {
        uint256 tokenId;
        address seller;
        uint256 price;
        bool active;
    }
    
    BettingTicket public bettingTicket;
    BettingToken public bettingToken;
    
    mapping(uint256 => Activity) public activities;
    mapping(uint256 => OrderBookEntry[]) public orderBooks; // activityId => orders
    mapping(address => uint256) public userBalances;
    
    uint256 private _activityIdCounter;
    uint256 public constant MIN_ACTIVITY_DURATION = 1 hours;
    uint256 public constant PLATFORM_FEE_PERCENT = 5; // 5%
    
    event ActivityCreated(uint256 indexed activityId, address indexed creator, string title, uint256 endTimestamp);
    event BetPlaced(uint256 indexed activityId, address indexed player, uint256 choiceIndex, uint256 amount, uint256 tokenId);
    event ActivityFinished(uint256 indexed activityId, uint256 winningChoice);
    event PrizeDistributed(uint256 indexed activityId, address indexed winner, uint256 amount);
    event OrderPlaced(uint256 indexed activityId, uint256 indexed tokenId, address seller, uint256 price);
    event OrderFilled(uint256 indexed activityId, uint256 indexed tokenId, address seller, address buyer, uint256 price);
    
    constructor() Ownable(msg.sender) {
        bettingTicket = new BettingTicket(address(this));
        bettingToken = new BettingToken();
    }
    
    function createActivity(
        string memory title,
        string[] memory choices,
        uint256 durationInSeconds
    ) external payable {
        require(choices.length >= 2, "At least 2 choices required");
        require(durationInSeconds >= MIN_ACTIVITY_DURATION, "Duration too short");
        require(msg.value > 0, "Prize pool required");
        
        uint256 activityId = _activityIdCounter++;
        Activity storage activity = activities[activityId];
        
        activity.creator = msg.sender;
        activity.title = title;
        activity.choices = choices;
        activity.totalPrizePool = msg.value;
        activity.endTimestamp = block.timestamp + durationInSeconds;
        activity.status = ActivityStatus.Active;
        activity.resultSet = false;
        
        emit ActivityCreated(activityId, msg.sender, title, activity.endTimestamp);
    }
    
    function placeBet(uint256 activityId, uint256 choiceIndex) external payable {
        Activity storage activity = activities[activityId];
        require(activity.status == ActivityStatus.Active, "Activity not active");
        require(block.timestamp < activity.endTimestamp, "Activity ended");
        require(choiceIndex < activity.choices.length, "Invalid choice");
        require(msg.value > 0, "Bet amount required");
        
        // Add to total prize pool
        activity.totalPrizePool += msg.value;
        activity.choiceBetAmounts[choiceIndex] += msg.value;
        
        // Mint betting ticket
        uint256 tokenId = bettingTicket.mintTicket(msg.sender, activityId, choiceIndex, msg.value);
        activity.choiceTickets[choiceIndex].push(tokenId);
        
        emit BetPlaced(activityId, msg.sender, choiceIndex, msg.value, tokenId);
    }
    
    function placeBetWithTokens(uint256 activityId, uint256 choiceIndex, uint256 amount) external {
        Activity storage activity = activities[activityId];
        require(activity.status == ActivityStatus.Active, "Activity not active");
        require(block.timestamp < activity.endTimestamp, "Activity ended");
        require(choiceIndex < activity.choices.length, "Invalid choice");
        require(amount > 0, "Bet amount required");
        
        // Transfer tokens from user
        require(bettingToken.transferFrom(msg.sender, address(this), amount), "Token transfer failed");
        
        // Convert tokens to ETH equivalent (1:1 ratio for simplicity)
        uint256 ethEquivalent = amount / 10**18;
        
        activity.totalPrizePool += ethEquivalent;
        activity.choiceBetAmounts[choiceIndex] += ethEquivalent;
        
        uint256 tokenId = bettingTicket.mintTicket(msg.sender, activityId, choiceIndex, ethEquivalent);
        activity.choiceTickets[choiceIndex].push(tokenId);
        
        emit BetPlaced(activityId, msg.sender, choiceIndex, ethEquivalent, tokenId);
    }
    
    function setResult(uint256 activityId, uint256 winningChoice) external {
        Activity storage activity = activities[activityId];
        require(msg.sender == activity.creator || msg.sender == owner(), "Not authorized");
        require(activity.status == ActivityStatus.Active, "Activity not active");
        require(winningChoice < activity.choices.length, "Invalid winning choice");
        
        activity.status = ActivityStatus.Finished;
        activity.winningChoice = winningChoice;
        activity.resultSet = true;
        
        emit ActivityFinished(activityId, winningChoice);
        
        // Distribute prizes
        _distributePrizes(activityId);
    }
    
    function _distributePrizes(uint256 activityId) private {
        Activity storage activity = activities[activityId];
        uint256[] memory winningTickets = activity.choiceTickets[activity.winningChoice];
        
        if (winningTickets.length == 0) {
            // No winners, return to creator
            payable(activity.creator).transfer(activity.totalPrizePool);
            return;
        }
        
        // Calculate platform fee
        uint256 platformFee = (activity.totalPrizePool * PLATFORM_FEE_PERCENT) / 100;
        uint256 distributablePrize = activity.totalPrizePool - platformFee;
        
        // Transfer platform fee to owner
        payable(owner()).transfer(platformFee);
        
        // Calculate total winning bet amount
        uint256 totalWinningBets = activity.choiceBetAmounts[activity.winningChoice];
        
        // Distribute prizes proportionally
        for (uint256 i = 0; i < winningTickets.length; i++) {
            uint256 tokenId = winningTickets[i];
            address winner = bettingTicket.ownerOf(tokenId);
            (, , uint256 betAmount,) = bettingTicket.ticketInfo(tokenId);
            
            uint256 winnerPrize = (distributablePrize * betAmount) / totalWinningBets;
            userBalances[winner] += winnerPrize;
            
            emit PrizeDistributed(activityId, winner, winnerPrize);
        }
    }
    
    function withdraw() external {
        uint256 amount = userBalances[msg.sender];
        require(amount > 0, "No balance to withdraw");
        
        userBalances[msg.sender] = 0;
        payable(msg.sender).transfer(amount);
    }
    
    // Order book functionality for ticket trading
    function placeOrder(uint256 activityId, uint256 tokenId, uint256 price) external {
        require(bettingTicket.ownerOf(tokenId) == msg.sender, "Not token owner");
        require(price > 0, "Price must be greater than 0");

        // Check if this contract is approved to transfer the token
        address approved = bettingTicket.getApproved(tokenId);
        require(approved == address(this), "Contract not approved to transfer token");

        orderBooks[activityId].push(OrderBookEntry({
            tokenId: tokenId,
            seller: msg.sender,
            price: price,
            active: true
        }));

        emit OrderPlaced(activityId, tokenId, msg.sender, price);
    }
    
    function fillOrder(uint256 activityId, uint256 orderIndex) external payable {
        require(orderIndex < orderBooks[activityId].length, "Invalid order index");
        
        OrderBookEntry storage order = orderBooks[activityId][orderIndex];
        require(order.active, "Order not active");
        require(msg.value >= order.price, "Insufficient payment");
        require(msg.sender != order.seller, "Cannot buy your own order");
        
        // Transfer payment to seller
        payable(order.seller).transfer(order.price);
        
        // Transfer ticket to buyer
        bettingTicket.transferFrom(order.seller, msg.sender, order.tokenId);
        
        // Mark order as filled
        order.active = false;
        
        // Refund excess payment
        if (msg.value > order.price) {
            payable(msg.sender).transfer(msg.value - order.price);
        }
        
        emit OrderFilled(activityId, order.tokenId, order.seller, msg.sender, order.price);
    }
    
    // View functions
    function getActivity(uint256 activityId) external view returns (
        address creator,
        string memory title,
        string[] memory choices,
        uint256 totalPrizePool,
        uint256 endTimestamp,
        ActivityStatus status,
        uint256 winningChoice,
        bool resultSet
    ) {
        Activity storage activity = activities[activityId];
        return (
            activity.creator,
            activity.title,
            activity.choices,
            activity.totalPrizePool,
            activity.endTimestamp,
            activity.status,
            activity.winningChoice,
            activity.resultSet
        );
    }
    
    function getActiveOrders(uint256 activityId) external view returns (
        uint256[] memory tokenIds,
        address[] memory sellers,
        uint256[] memory prices
    ) {
        OrderBookEntry[] storage orders = orderBooks[activityId];
        uint256 activeCount = 0;
        
        // Count active orders
        for (uint256 i = 0; i < orders.length; i++) {
            if (orders[i].active) {
                activeCount++;
            }
        }
        
        // Fill arrays
        tokenIds = new uint256[](activeCount);
        sellers = new address[](activeCount);
        prices = new uint256[](activeCount);
        
        uint256 index = 0;
        for (uint256 i = 0; i < orders.length; i++) {
            if (orders[i].active) {
                tokenIds[index] = orders[i].tokenId;
                sellers[index] = orders[i].seller;
                prices[index] = orders[i].price;
                index++;
            }
        }
    }
    
    function getChoiceBetAmount(uint256 activityId, uint256 choiceIndex) external view returns (uint256) {
        return activities[activityId].choiceBetAmounts[choiceIndex];
    }
    
    function getTotalActivities() external view returns (uint256) {
        return _activityIdCounter;
    }
    
    function helloworld() pure external returns(string memory) {
        return "hello world";
    }
}