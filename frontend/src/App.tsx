import { Web3Provider } from './contexts/Web3Context';
import BettingApp from './components/BettingApp';
import './App.css';

function App() {
  return (
    <Web3Provider>
      <BettingApp />
    </Web3Provider>
  );
}

export default App;
