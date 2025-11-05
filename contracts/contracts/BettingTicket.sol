// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract BettingTicket is ERC721, Ownable {
    struct TicketInfo {
        uint256 activityId;
        uint256 choiceIndex;
        uint256 betAmount;
        uint256 timestamp;
    }
    
    mapping(uint256 => TicketInfo) public ticketInfo;
    mapping(uint256 => uint256) public ticketPrices; // tokenId => price for sale
    
    uint256 private _tokenIdCounter;
    
    event TicketMinted(uint256 tokenId, address to, uint256 activityId, uint256 choiceIndex, uint256 amount);
    event TicketListedForSale(uint256 tokenId, uint256 price);
    event TicketSold(uint256 tokenId, address from, address to, uint256 price);
    
    constructor(address initialOwner) ERC721("BettingTicket", "BET") Ownable(initialOwner) {}
    
    function mintTicket(
        address to,
        uint256 activityId,
        uint256 choiceIndex,
        uint256 betAmount
    ) external onlyOwner returns (uint256) {
        uint256 tokenId = _tokenIdCounter++;
        
        ticketInfo[tokenId] = TicketInfo({
            activityId: activityId,
            choiceIndex: choiceIndex,
            betAmount: betAmount,
            timestamp: block.timestamp
        });
        
        _safeMint(to, tokenId);
        
        emit TicketMinted(tokenId, to, activityId, choiceIndex, betAmount);
        return tokenId;
    }
    
    function listForSale(uint256 tokenId, uint256 price) external {
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        require(price > 0, "Price must be greater than 0");
        
        ticketPrices[tokenId] = price;
        approve(address(this), tokenId);
        
        emit TicketListedForSale(tokenId, price);
    }
    
    function buyTicket(uint256 tokenId) external payable {
        uint256 price = ticketPrices[tokenId];
        require(price > 0, "Ticket not for sale");
        require(msg.value >= price, "Insufficient payment");
        
        address seller = ownerOf(tokenId);
        require(seller != msg.sender, "Cannot buy your own ticket");
        
        // Transfer payment to seller
        payable(seller).transfer(price);
        
        // Transfer ticket to buyer
        _transfer(seller, msg.sender, tokenId);
        
        // Remove from sale
        ticketPrices[tokenId] = 0;
        
        // Refund excess payment
        if (msg.value > price) {
            payable(msg.sender).transfer(msg.value - price);
        }
        
        emit TicketSold(tokenId, seller, msg.sender, price);
    }
    
    function cancelSale(uint256 tokenId) external {
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        require(ticketPrices[tokenId] > 0, "Ticket not for sale");
        
        ticketPrices[tokenId] = 0;
        _approve(address(0), tokenId, msg.sender);
    }
    
    function getTicketsByActivity(uint256 activityId) external view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < _tokenIdCounter; i++) {
            if (ticketInfo[i].activityId == activityId) {
                count++;
            }
        }

        uint256[] memory tickets = new uint256[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < _tokenIdCounter; i++) {
            if (ticketInfo[i].activityId == activityId) {
                tickets[index] = i;
                index++;
            }
        }

        return tickets;
    }

    function getTicketsByOwner(address owner) external view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < _tokenIdCounter; i++) {
            try this.ownerOf(i) returns (address tokenOwner) {
                if (tokenOwner == owner) {
                    count++;
                }
            } catch {
                // Token doesn't exist or burned
                continue;
            }
        }

        uint256[] memory tickets = new uint256[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < _tokenIdCounter; i++) {
            try this.ownerOf(i) returns (address tokenOwner) {
                if (tokenOwner == owner) {
                    tickets[index] = i;
                    index++;
                }
            } catch {
                continue;
            }
        }

        return tickets;
    }

    function getTicketsByOwnerAndActivity(address owner, uint256 activityId) external view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < _tokenIdCounter; i++) {
            try this.ownerOf(i) returns (address tokenOwner) {
                if (tokenOwner == owner && ticketInfo[i].activityId == activityId) {
                    count++;
                }
            } catch {
                continue;
            }
        }

        uint256[] memory tickets = new uint256[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < _tokenIdCounter; i++) {
            try this.ownerOf(i) returns (address tokenOwner) {
                if (tokenOwner == owner && ticketInfo[i].activityId == activityId) {
                    tickets[index] = i;
                    index++;
                }
            } catch {
                continue;
            }
        }

        return tickets;
    }

    function totalSupply() external view returns (uint256) {
        return _tokenIdCounter;
    }
}