const express = require('express');
const { Blockchain } = require('./blockchain');

const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ID = process.env.NODE_ID || 'node1';

app.use(express.json());
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

const blockchain = new Blockchain();

// Seed initial balance untuk demo
blockchain.pendingTransactions.push({ from: null, to: 'alice', amount: 100 });
blockchain.pendingTransactions.push({ from: null, to: 'bob', amount: 50 });
blockchain.minePendingTransactions('system');

app.get('/health', (req, res) => {
  res.json({ status: 'ok', node: NODE_ID });
});

app.get('/chain', (req, res) => {
  res.json({
    node: NODE_ID,
    length: blockchain.chain.length,
    chain: blockchain.chain,
    isValid: blockchain.isChainValid(),
  });
});

app.get('/balance/:address', (req, res) => {
  const balance = blockchain.getBalance(req.params.address);
  res.json({ address: req.params.address, balance });
});

app.get('/pending', (req, res) => {
  res.json({ pending: blockchain.pendingTransactions });
});

app.post('/transaction', (req, res) => {
  const { from, to, amount } = req.body;
  try {
    blockchain.addTransaction({ from, to, amount: Number(amount) });
    res.json({ message: 'Transaction added to pending pool', from, to, amount });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/mine', (req, res) => {
  const { miner = 'miner1' } = req.body;
  if (blockchain.pendingTransactions.length === 0) {
    return res.status(400).json({ error: 'No pending transactions to mine' });
  }
  const block = blockchain.minePendingTransactions(miner);
  res.json({ message: 'Block mined successfully', block, node: NODE_ID });
});

app.get('/validate', (req, res) => {
  res.json({ valid: blockchain.isChainValid(), node: NODE_ID });
});

app.listen(PORT, () => {
  console.log(`Blockchain node [${NODE_ID}] running on port ${PORT}`);
});
