import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ethers, BrowserProvider, Contract, Signer } from 'ethers';
import { CONTRACT_ADDRESSES } from '../contracts/addresses';
import EasyBetABI from '../contracts/EasyBet.json';
import BettingTicketABI from '../contracts/BettingTicket.json';
import BettingTokenABI from '../contracts/BettingToken.json';

interface Web3ContextType {
  provider: BrowserProvider | null;
  signer: Signer | null;
  account: string | null;
  easyBetContract: Contract | null;
  ticketContract: Contract | null;
  tokenContract: Contract | null;
  connectWallet: () => Promise<void>;
  isConnected: boolean;
}

const Web3Context = createContext<Web3ContextType>({
  provider: null,
  signer: null,
  account: null,
  easyBetContract: null,
  ticketContract: null,
  tokenContract: null,
  connectWallet: async () => {},
  isConnected: false,
});

export const useWeb3 = () => useContext(Web3Context);

interface Props {
  children: ReactNode;
}

export const Web3Provider: React.FC<Props> = ({ children }) => {
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<Signer | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [easyBetContract, setEasyBetContract] = useState<Contract | null>(null);
  const [ticketContract, setTicketContract] = useState<Contract | null>(null);
  const [tokenContract, setTokenContract] = useState<Contract | null>(null);

  const connectWallet = async () => {
    if (typeof window.ethereum === 'undefined') {
      alert('Please install MetaMask!');
      return;
    }

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send('eth_requestAccounts', []);
      const signer = await provider.getSigner();
      const account = accounts[0];

      setProvider(provider);
      setSigner(signer);
      setAccount(account);

      // Initialize contracts
      console.log('Initializing contracts with addresses:', CONTRACT_ADDRESSES);
      console.log('Signer address:', account);

      // Check if contract code exists
      const easyBetCode = await provider.getCode(CONTRACT_ADDRESSES.EasyBet);
      const ticketCode = await provider.getCode(CONTRACT_ADDRESSES.BettingTicket);
      const tokenCode = await provider.getCode(CONTRACT_ADDRESSES.BettingToken);

      console.log('EasyBet code length:', easyBetCode.length);
      console.log('BettingTicket code length:', ticketCode.length);
      console.log('BettingToken code length:', tokenCode.length);

      if (easyBetCode === '0x' || ticketCode === '0x' || tokenCode === '0x') {
        alert('⚠️ Contract not deployed at configured addresses! Please redeploy.');
        return;
      }

      const easyBet = new ethers.Contract(
        CONTRACT_ADDRESSES.EasyBet,
        EasyBetABI.abi,
        signer
      );
      const ticket = new ethers.Contract(
        CONTRACT_ADDRESSES.BettingTicket,
        BettingTicketABI.abi,
        signer
      );
      const token = new ethers.Contract(
        CONTRACT_ADDRESSES.BettingToken,
        BettingTokenABI.abi,
        signer
      );

      // Test contract call
      try {
        const helloworld = await easyBet.helloworld();
        console.log('✅ Contract test call successful:', helloworld);
      } catch (testError) {
        console.error('❌ Contract test call failed:', testError);
      }

      setEasyBetContract(easyBet);
      setTicketContract(ticket);
      setTokenContract(token);

      console.log('✅ Wallet connected:', account);
    } catch (error) {
      console.error('Error connecting wallet:', error);
      alert('Failed to connect wallet');
    }
  };

  useEffect(() => {
    if (typeof window.ethereum !== 'undefined') {
      const handleAccountsChanged = async (accounts: string[]) => {
        console.log('Accounts changed:', accounts);
        if (accounts.length > 0) {
          const newAccount = accounts[0];
          setAccount(newAccount);

          // Reinitialize contracts with new signer
          try {
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const easyBet = new ethers.Contract(
              CONTRACT_ADDRESSES.EasyBet,
              EasyBetABI.abi,
              signer
            );
            const ticket = new ethers.Contract(
              CONTRACT_ADDRESSES.BettingTicket,
              BettingTicketABI.abi,
              signer
            );
            const token = new ethers.Contract(
              CONTRACT_ADDRESSES.BettingToken,
              BettingTokenABI.abi,
              signer
            );

            setEasyBetContract(easyBet);
            setTicketContract(ticket);
            setTokenContract(token);
            setSigner(signer);

            console.log('✅ Contracts reinitialized for new account:', newAccount);
          } catch (error) {
            console.error('Error reinitializing contracts:', error);
          }
        } else {
          setAccount(null);
          setEasyBetContract(null);
          setTicketContract(null);
          setTokenContract(null);
          setSigner(null);
        }
      };

      window.ethereum.on('accountsChanged', handleAccountsChanged);

      // Cleanup
      return () => {
        if (window.ethereum.removeListener) {
          window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
        }
      };
    }
  }, []);

  const value: Web3ContextType = {
    provider,
    signer,
    account,
    easyBetContract,
    ticketContract,
    tokenContract,
    connectWallet,
    isConnected: !!account,
  };

  return <Web3Context.Provider value={value}>{children}</Web3Context.Provider>;
};
