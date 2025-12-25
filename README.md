# DNAi Protocol Vesting Interface

The official asset management interface for the **DNAi Protocol**. This application provides token holders with a secure and transparent way to monitor their vesting schedules and claim vested tokens on the X Layer network.

![DNAi Vesting Interface](docs/screenshot.png)

## 🛡️ Core Functionality

- **Vesting Schedule Visualization**: Real-time tracking of cliff and linear vesting progress.
- **Secure Wallet Integration**: Native support for the **OKX Wallet** to ensure secure transaction signing.
- **Consolidated Claims**: Efficient "Claim All" functionality to batch multiple available rewards into a single transaction, minimizing gas costs.
- **Transparency & Verification**: Enables users to verify their allocations by searching any valid wallet address on the network.
- **Dynamic Network Support**: Fully configurable for both X Layer Mainnet and Testnet environments.

## 🛠 Technical Architecture

- **Frontend**: Built with React and TypeScript for a robust, type-safe user interface.
- **Blockchain Connectivity**: Utilizes Ethers.js v6 for direct interaction with smart contracts.
- **Performance**: Optimized via Vite for fast loading and low latency.
- **Animations**: Subtle, purposeful interactions powered by Framer Motion to enhance the user experience.

## 📦 Deployment & Setup

### Requirements

- Node.js (v18 or higher)
- A browser with the OKX Wallet extension installed

### Installation

1. Clone the repository to your local machine.

2. Install dependencies:
   ```bash
   npm install
   ```

### Running Locally

```bash
npm run dev
```
The application will be accessible at `http://localhost:5173`.

### Production Build

To generate an optimized build for production deployment:
```bash
npm run build
```
The resulting static files will be located in the `dist/` directory.

## ⚙️ Interface Configuration

The application is contract-agnostic. Administrators or users can configure the environment via the **Settings Interface**:

- **Vesting Contract Address**: The deployed address of the CliffLinearVesting contract.
- **Chain ID**: The hex value of the target blockchain (e.g., `0xc4` for X Layer Mainnet).
- **RPC URL**: The official RPC endpoint for the network.

