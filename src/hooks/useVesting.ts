import { useState, useCallback, useEffect } from 'react';
import { ethers } from 'ethers';
import VestingABI from '../contracts/CliffLinearVesting.json';

export interface Schedule {
    id: number;
    cliffTime: bigint;
    cliffAmount: bigint;
    linearStartTime: bigint;
    linearEndTime: bigint;
    linearAmount: bigint;
    claimed: bigint;
    claimable: bigint;
}

export function useVesting() {
    const [account, setAccount] = useState<string | null>(null);
    const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [loading, setLoading] = useState(false);
    const [tokenSymbol, setTokenSymbol] = useState('$DNAi');

    // Dynamic Settings
    const [contractAddress, setContractAddress] = useState(localStorage.getItem('vesting_addr') || '0xf2d5E12A85635Eccb499787a9739201A60a3675C');
    const [chainConfig, setChainConfig] = useState(() => {
        const saved = localStorage.getItem('chain_config');
        return saved ? JSON.parse(saved) : {
            chainId: '0xc4',
            name: 'X Layer Mainnet',
            rpc: 'https://rpc.xlayer.com'
        };
    });

    const disconnect = useCallback(() => {
        setAccount(null);
        setProvider(null);
        setSchedules([]);
    }, []);

    const updateSettings = useCallback((addr: string, chain: any) => {
        setContractAddress(addr);
        setChainConfig(chain);
        localStorage.setItem('vesting_addr', addr);
        localStorage.setItem('chain_config', JSON.stringify(chain));
    }, []);

    const connectWallet = useCallback(async () => {
        // Prefer okxwallet if available
        const ethereum = (window as any).okxwallet || (window as any).ethereum;

        if (!ethereum) {
            alert('OKX Wallet not detected! Please install the extension.');
            return;
        }

        try {
            setLoading(true);

            // Request accounts first to ensure permissions
            const accounts = await ethereum.request({ method: 'eth_requestAccounts' });

            const browserProvider = new ethers.BrowserProvider(ethereum);

            // Set account and provider immediately
            setAccount(accounts[0]);
            setProvider(browserProvider);

            // Try switching chain after connecting
            try {
                await ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: chainConfig.chainId }],
                });
            } catch (switchError: any) {
                if (switchError.code === 4902) {
                    try {
                        await ethereum.request({
                            method: 'wallet_addEthereumChain',
                            params: [
                                {
                                    chainId: chainConfig.chainId,
                                    chainName: chainConfig.name,
                                    nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
                                    rpcUrls: [chainConfig.rpc],
                                },
                            ],
                        });
                    } catch (addError) {
                        console.error("Failed to add X Layer:", addError);
                    }
                }
            }
        } catch (error: any) {
            console.error("Connection failed:", error);
            alert("Connection failed: " + (error.message || "Unknown error"));
        } finally {
            setLoading(false);
        }
    }, [chainConfig]);

    const fetchSchedules = useCallback(async (targetAddress?: string) => {
        const addressToQuery = targetAddress || account;
        if (!addressToQuery || !provider) return;

        try {
            setLoading(true);
            const signer = await provider.getSigner();
            const contract = new ethers.Contract(contractAddress, VestingABI, signer);

            const count = await contract.getScheduleCount(addressToQuery);
            const tempSchedules: Schedule[] = [];

            for (let i = 0; i < Number(count); i++) {
                const schedule = await contract.getSchedule(addressToQuery, i);
                const claimable = await contract.claimableAmount(addressToQuery, i);

                tempSchedules.push({
                    id: i,
                    cliffTime: schedule.cliffTime,
                    cliffAmount: schedule.cliffAmount,
                    linearStartTime: schedule.linearStartTime,
                    linearEndTime: schedule.linearEndTime,
                    linearAmount: schedule.linearAmount,
                    claimed: schedule.claimed,
                    claimable: claimable
                });
            }

            setSchedules(tempSchedules);
        } catch (error) {
            console.error("Failed to fetch schedules:", error);
        } finally {
            setLoading(false);
        }
    }, [account, provider, contractAddress]);

    const claim = async (id: number) => {
        if (!provider) return;
        try {
            setLoading(true);
            const signer = await provider.getSigner();
            const contract = new ethers.Contract(contractAddress, VestingABI, signer);
            const tx = await contract.claim(id);
            await tx.wait();
            await fetchSchedules();
        } catch (error) {
            console.error("Claim failed:", error);
            alert("Claim failed: " + (error as any).message);
        } finally {
            setLoading(false);
        }
    };

    const claimAll = async () => {
        if (!provider) return;
        try {
            setLoading(true);
            const signer = await provider.getSigner();
            const contract = new ethers.Contract(contractAddress, VestingABI, signer);
            const tx = await contract.claimAll();
            await tx.wait();
            await fetchSchedules();
        } catch (error) {
            console.error("Claim All failed:", error);
            alert("Claim All failed: " + (error as any).message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const checkConnection = async () => {
            const ethereum = (window as any).okxwallet || (window as any).ethereum;
            if (ethereum && ethereum.request) {
                try {
                    const accounts = await ethereum.request({ method: 'eth_accounts' });
                    if (accounts && accounts.length > 0) {
                        setAccount(accounts[0]);
                        setProvider(new ethers.BrowserProvider(ethereum));
                    }
                } catch (err) {
                    // console.error("Check connection failed:", err); // Suppress non-critical errors
                }
            }
        };
        checkConnection();
    }, []);

    useEffect(() => {
        if (account) {
            fetchSchedules();
        }
    }, [account, fetchSchedules]);

    return {
        account,
        connectWallet,
        disconnect,
        schedules,
        loading,
        claim,
        claimAll,
        tokenSymbol,
        fetchSchedules,
        contractAddress,
        chainConfig,
        updateSettings
    };
}
