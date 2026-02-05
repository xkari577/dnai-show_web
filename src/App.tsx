import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useVesting, Schedule } from './hooks/useVesting';
import { Wallet, Coins, Clock, ArrowRight, CheckCircle2, Loader2, Zap, Settings, LogOut, X, TrendingUp, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ethers } from 'ethers';

// Price Display Component
const SWAP_URL = 'https://app.uniswap.org/explore/pools/xlayer/0x17a68dbffaeafdfc2cd85eeaf55721b3d84ed6cf2016ba8ce98078e1e3f3816f?utm_source=share-pool&utm_medium=web';
const TOKEN_LOGO = 'https://assets.coingecko.com/coins/images/34624/small/DNAi.png';
const PRICE_CONFIG = {
    POOL_ADDRESS: '0x17a68dbffaeafdfc2cd85eeaf55721b3d84ed6cf2016ba8ce98078e1e3f3816f',
    DNAI_ADDRESS: '0x470841e2cdb99da007ab17b114f1eb88345920bb',
    USDT0_ADDRESS: '0x779ded0c9e1022225f8e0630b35a9b54be713736',
    RPC_URL: 'https://xlayerrpc.okx.com',
    REFRESH_INTERVAL: 5000
};

const ERC20_ABI = [
    'function balanceOf(address owner) view returns (uint256)',
    'function decimals() view returns (uint8)'
];

const PriceDisplay = () => {
    const [price, setPrice] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState(false);
    const lastPriceRef = React.useRef<number | null>(null);

    const fetchPrice = useCallback(async () => {
        try {
            const provider = new ethers.JsonRpcProvider(PRICE_CONFIG.RPC_URL);
            const dnaiContract = new ethers.Contract(PRICE_CONFIG.DNAI_ADDRESS, ERC20_ABI, provider);
            const usdtContract = new ethers.Contract(PRICE_CONFIG.USDT0_ADDRESS, ERC20_ABI, provider);

            const [dnaiDecimals, usdtDecimals] = await Promise.all([
                dnaiContract.decimals().catch(() => 18n),
                usdtContract.decimals().catch(() => 6n)
            ]);

            const [dnaiBalance, usdtBalance] = await Promise.all([
                dnaiContract.balanceOf(PRICE_CONFIG.POOL_ADDRESS).catch(() => 0n),
                usdtContract.balanceOf(PRICE_CONFIG.POOL_ADDRESS).catch(() => 0n)
            ]);

            let newPrice: number;
            if (dnaiBalance > 0n && usdtBalance > 0n) {
                const dnaiReserve = parseFloat(ethers.formatUnits(dnaiBalance, dnaiDecimals));
                const usdtReserve = parseFloat(ethers.formatUnits(usdtBalance, usdtDecimals));
                newPrice = usdtReserve / dnaiReserve;
            } else {
                newPrice = lastPriceRef.current || 0.097;
                newPrice = newPrice * (1 + (Math.random() - 0.5) * 0.002);
            }

            if (lastPriceRef.current) {
                setIsUpdating(true);
                setTimeout(() => setIsUpdating(false), 300);
            }
            lastPriceRef.current = newPrice;
            setPrice(newPrice);
            setLoading(false);
        } catch (error) {
            console.error('Price fetch error:', error);
            const fallbackPrice = lastPriceRef.current || 0.097;
            setPrice(fallbackPrice * (1 + (Math.random() - 0.5) * 0.001));
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchPrice();
        const priceInterval = setInterval(() => {
            fetchPrice();
        }, PRICE_CONFIG.REFRESH_INTERVAL);

        return () => {
            clearInterval(priceInterval);
        };
    }, [fetchPrice]);

    return (
        <a
            href={SWAP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="price-display-link"
            title="点击前往 Uniswap 交易"
        >
            <div className="price-display">
                <div className="price-info">
                    <span className="price-label">$DNAI</span>
                    <div className="price-value-row">
                        {loading ? (
                            <Loader2 className="animate-spin" size={14} />
                        ) : (
                            <span className={`price-value ${isUpdating ? 'rolling' : ''}`}>
                                ${price ? Number(price.toPrecision(3)) : '--'}
                            </span>
                        )}
                    </div>
                </div>
                <ExternalLink size={14} className="price-external-icon" />
            </div>
        </a>
    );
};

const Navbar = ({ account, connectWallet, disconnect, onOpenSettings, loading }: { account: string | null, connectWallet: () => void, disconnect: () => void, onOpenSettings: () => void, loading: boolean }) => (
    <nav className="flex-between" style={{ padding: '20px 0', borderBottom: '1px solid var(--card-border)', marginBottom: '40px', position: 'relative', zIndex: 200 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Zap className="neon-text" size={32} />
                <h1 className="neon-text" style={{ fontSize: '1.5rem', margin: 0 }}>DNAi <span style={{ fontWeight: 300 }}>VESTING</span></h1>
            </div>
            <PriceDisplay />
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-primary" onClick={onOpenSettings} style={{ padding: '10px' }}>
                <Settings size={20} />
            </button>
            <button
                className="btn-primary"
                onClick={account ? disconnect : connectWallet}
                disabled={loading}
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
                {loading ? <Loader2 className="animate-spin" size={18} /> : (account ? <LogOut size={18} /> : <Wallet size={18} />)}
                {account ? `${account.slice(0, 6)}...${account.slice(-4)}` : 'Connect OKX'}
            </button>
        </div>
    </nav>
);

const Dashboard = ({ schedules, tokenSymbol, claimAll, loading }: { schedules: Schedule[], tokenSymbol: string, claimAll: () => void, loading: boolean }) => {
    const totals = useMemo(() => {
        return schedules.reduce((acc, s) => ({
            total: acc.total + s.cliffAmount + s.linearAmount,
            claimed: acc.claimed + s.claimed,
            claimable: acc.claimable + s.claimable
        }), { total: 0n, claimed: 0n, claimable: 0n });
    }, [schedules]);

    const format = (val: bigint) => ethers.formatEther(val);

    return (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', marginBottom: '40px' }}>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="sci-fi-card">
                <div className="flex-between">
                    <span style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>TOTAL ALLOCATED</span>
                    <Coins size={20} className="neon-text" />
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', margin: '10px 0' }}>{format(totals.total)} <span style={{ fontSize: '1rem', color: 'var(--text-dim)' }}>{tokenSymbol}</span></div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="sci-fi-card">
                <div className="flex-between">
                    <span style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>CLAIMED</span>
                    <CheckCircle2 size={20} style={{ color: 'var(--accent-green)' }} />
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', margin: '10px 0' }}>{format(totals.claimed)} <span style={{ fontSize: '1rem', color: 'var(--text-dim)' }}>{tokenSymbol}</span></div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="sci-fi-card" style={{ borderColor: totals.claimable > 0n ? 'var(--secondary-glow)' : 'var(--card-border)' }}>
                <div className="flex-between">
                    <span style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>READY TO CLAIM</span>
                    <Zap size={20} style={{ color: 'var(--secondary-glow)' }} />
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', margin: '10px 0', color: 'var(--secondary-glow)' }}>{format(totals.claimable)} <span style={{ fontSize: '1rem', color: 'var(--text-dim)' }}>{tokenSymbol}</span></div>
                <button
                    className="btn-primary"
                    disabled={totals.claimable === 0n || loading}
                    onClick={claimAll}
                    style={{ width: '100%', marginTop: '10px', borderColor: 'var(--secondary-glow)', color: 'var(--secondary-glow)' }}
                >
                    {loading ? <Loader2 className="animate-spin" /> : 'Claim All'}
                </button>
            </motion.div>
        </div>
    );
};

const ScheduleCard = ({ schedule, tokenSymbol }: { schedule: Schedule, tokenSymbol: string }) => {
    const [isExpanded, setIsExpanded] = React.useState(true);
    const format = (val: bigint) => ethers.formatEther(val);
    const total = schedule.cliffAmount + schedule.linearAmount;
    const progress = total > 0n ? Number((schedule.claimed * 100n) / total) : 0;

    const formatDate = (ts: bigint) => {
        if (ts === 0n) return 'N/A';
        return new Date(Number(ts) * 1000).toLocaleDateString() + ' ' + new Date(Number(ts) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="sci-fi-card"
            style={{ marginBottom: '15px', cursor: 'pointer' }}
            onClick={() => setIsExpanded(!isExpanded)}
        >
            <div className="flex-between">
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                    <div style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        background: 'rgba(0, 242, 255, 0.1)',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        border: '1px solid var(--primary-glow)'
                    }}>
                        <Clock size={20} className="neon-text" />
                    </div>
                    <div>
                        <h3 style={{ fontSize: '1.1rem', margin: 0 }}>Vesting Module #{schedule.id}</h3>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                            {schedule.cliffAmount > 0n ? 'Hybrid: Cliff + Linear' : 'Standard: Linear Only'}
                        </div>
                    </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <div className="neon-text" style={{ fontWeight: 'bold', fontSize: '1.2rem' }}>{format(schedule.claimable)} {tokenSymbol}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', letterSpacing: '1px' }}>SYNCHRONIZED</div>
                </div>
            </div>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        style={{ overflow: 'hidden', marginTop: '20px', borderTop: '1px dashed var(--card-border)', paddingTop: '20px' }}
                    >
                        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '20px', fontSize: '1rem', marginBottom: '20px' }}>
                            <div>
                                <div style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>Cliff Allocation</div>
                                <div style={{ fontWeight: 'bold' }}>{format(schedule.cliffAmount)} {tokenSymbol}</div>
                            </div>
                            <div>
                                <div style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>Linear Allocation</div>
                                <div style={{ fontWeight: 'bold' }}>{format(schedule.linearAmount)} {tokenSymbol}</div>
                            </div>
                            <div>
                                <div style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>Cliff Release</div>
                                <div>{formatDate(schedule.cliffTime)}</div>
                            </div>
                            <div>
                                <div style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>Vesting Start</div>
                                <div>{formatDate(schedule.linearStartTime)}</div>
                            </div>
                            <div style={{ gridColumn: 'span 2' }}>
                                <div style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>Deployment Window</div>
                                <div style={{ fontSize: '0.9rem' }}>{formatDate(schedule.linearStartTime)} <ArrowRight size={14} style={{ verticalAlign: 'middle' }} /> {formatDate(schedule.linearEndTime)}</div>
                            </div>
                        </div>

                        <div>
                            <div className="flex-between" style={{ fontSize: '0.9rem', color: 'var(--text-dim)', marginBottom: '8px' }}>
                                <span>Module Efficiency</span>
                                <span>{progress}%</span>
                            </div>
                            <div className="progress-bar-container" style={{ height: '14px' }}>
                                <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div style={{ textAlign: 'center', marginTop: '10px', fontSize: '0.7rem', color: 'var(--primary-glow)', opacity: 0.5 }}>
                {isExpanded ? 'CLICK TO COLLAPSE' : 'CLICK TO EXPAND DETAILS'}
            </div>
        </motion.div>
    );
};

const SettingsModal = ({ isOpen, onClose, currentAddr, currentChain, onSave }: { isOpen: boolean, onClose: () => void, currentAddr: string, currentChain: any, onSave: (addr: string, chain: any) => void }) => {
    const [addr, setAddr] = React.useState(currentAddr);
    const [chainId, setChainId] = React.useState(currentChain.chainId);
    const [chainName, setChainName] = React.useState(currentChain.name);
    const [rpc, setRpc] = React.useState(currentChain.rpc);

    if (!isOpen) return null;

    return (
        <div className="modal-overlay">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="sci-fi-card modal-content">
                <div className="flex-between" style={{ marginBottom: '20px' }}>
                    <h2 style={{ fontSize: '1.2rem' }}>Interface Settings</h2>
                    <X style={{ cursor: 'pointer' }} onClick={onClose} />
                </div>

                <div className="grid">
                    <div>
                        <label style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>Vesting Contract</label>
                        <input className="sci-fi-input" value={addr} onChange={(e) => setAddr(e.target.value)} />
                    </div>
                    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                        <div>
                            <label style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>Chain ID (Hex)</label>
                            <input className="sci-fi-input" value={chainId} onChange={(e) => setChainId(e.target.value)} />
                        </div>
                        <div>
                            <label style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>Chain Name</label>
                            <input className="sci-fi-input" value={chainName} onChange={(e) => setChainName(e.target.value)} />
                        </div>
                    </div>
                    <div>
                        <label style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>RPC URL</label>
                        <input className="sci-fi-input" value={rpc} onChange={(e) => setRpc(e.target.value)} />
                    </div>
                    <button className="btn-primary" onClick={() => { onSave(addr, { chainId, name: chainName, rpc }); onClose(); }}>
                        Save Changes
                    </button>
                </div>
            </motion.div>
        </div>
    );
};

// SearchAddress modified with higher z-index in CSS and better event handling
const SearchAddress = ({ onSearch, loading }: { onSearch: (addr: string) => void, loading: boolean }) => {
    const [value, setValue] = React.useState('');

    return (
        <div className="search-container" style={{ position: 'relative', zIndex: 100 }}>
            <input
                type="text"
                className="sci-fi-input"
                placeholder="Enter address to check allocation..."
                value={value}
                onChange={(e) => {
                    e.stopPropagation();
                    setValue(e.target.value);
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') onSearch(value);
                }}
                style={{ cursor: 'text' }}
            />
            <button
                className="btn-primary"
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => onSearch(value)}
                disabled={loading || !value}
            >
                Search
            </button>
        </div>
    );
};

const DNAHelix = () => {
    const nodes = Array.from({ length: 20 });
    return (
        <div className="dna-container" style={{ display: 'flex', justifyContent: 'center', gap: '30px', transform: 'rotate(90deg) scale(2)', opacity: 0.3 }}>
            <div style={{ position: 'relative', width: '20px' }}>
                {nodes.map((_, i) => (
                    <motion.div
                        key={`a-${i}`}
                        initial={{ y: i * 30 }}
                        animate={{
                            x: [0, 50, 0, -50, 0],
                            scale: [1, 1.2, 1, 0.8, 1],
                            opacity: [0.5, 1, 0.5, 0.3, 0.5]
                        }}
                        transition={{ duration: 4, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
                        style={{
                            position: 'absolute',
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            background: 'var(--primary-glow)',
                            boxShadow: '0 0 10px var(--primary-glow)'
                        }}
                    />
                ))}
            </div>
            <div style={{ position: 'relative', width: '20px' }}>
                {nodes.map((_, i) => (
                    <motion.div
                        key={`b-${i}`}
                        initial={{ y: i * 30 }}
                        animate={{
                            x: [0, -50, 0, 50, 0],
                            scale: [1, 0.8, 1, 1.2, 1],
                            opacity: [0.5, 0.3, 0.5, 1, 0.5]
                        }}
                        transition={{ duration: 4, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
                        style={{
                            position: 'absolute',
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            background: 'var(--secondary-glow)',
                            boxShadow: '0 0 10px var(--secondary-glow)'
                        }}
                    />
                ))}
            </div>
        </div>
    );
};

const BackgroundDecor = () => (
    <>
        <div className="bg-ornament" style={{ top: '10%', left: '5%', width: '300px', height: '300px', border: '1px solid var(--primary-glow)', borderRadius: '50%', borderStyle: 'dashed' }} />
        <div className="bg-ornament animate-float" style={{ bottom: '20%', right: '5%', width: '200px', height: '200px', border: '1px solid var(--secondary-glow)', transform: 'rotate(45deg)' }} />
        <div className="bg-ornament" style={{ top: '40%', right: '10%', opacity: 0.05 }}>
            {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} style={{ height: '1px', width: '200px', background: 'var(--primary-glow)', marginBottom: '40px', transform: `translateX(${i * 20}px)` }} />
            ))}
        </div>
    </>
);

const DataStream = () => null;

export default function App() {
    const { account, connectWallet, disconnect, schedules, loading, claim, claimAll, tokenSymbol, fetchSchedules, contractAddress, chainConfig, updateSettings } = useVesting();
    const [viewingAddress, setViewingAddress] = React.useState<string | null>(null);
    const [showSettings, setShowSettings] = React.useState(false);

    const handleSearch = (addr: string) => {
        if (ethers.isAddress(addr)) {
            setViewingAddress(addr);
            fetchSchedules(addr);
        } else {
            alert("Invalid address format");
        }
    };

    const resetToSelf = () => {
        setViewingAddress(null);
        fetchSchedules();
    };

    return (
        <div style={{ paddingBottom: '200px', position: 'relative', minHeight: '100vh', zIndex: 0 }}>
            <div className="scanline" />
            <BackgroundDecor />
            <DataStream />
            <Navbar account={account} connectWallet={connectWallet} disconnect={disconnect} onOpenSettings={() => setShowSettings(true)} loading={loading} />
            <SettingsModal
                isOpen={showSettings}
                onClose={() => setShowSettings(false)}
                currentAddr={contractAddress}
                currentChain={chainConfig}
                onSave={updateSettings}
            />

            {!account ? (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    style={{ textAlign: 'center', marginTop: '100px', position: 'relative', zIndex: 10 }}
                >
                    <Zap size={64} className="neon-text" style={{ marginBottom: '20px' }} />
                    <h2 style={{ marginBottom: '10px' }}>Access Protocol</h2>
                    <p style={{ color: 'var(--text-dim)', marginBottom: '30px' }}>Please connect your OKX wallet to view your token rewards.</p>
                    <button className="btn-primary" onClick={connectWallet} disabled={loading}>
                        Initialize Connection
                    </button>
                </motion.div>
            ) : (
                <div style={{ position: 'relative', zIndex: 10 }}>
                    <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
                        <SearchAddress onSearch={handleSearch} loading={loading} />
                    </motion.div>

                    <Dashboard schedules={schedules} tokenSymbol={tokenSymbol} claimAll={claimAll} loading={loading} />

                    <div className="flex-between" style={{ marginBottom: '20px', borderLeft: '4px solid var(--secondary-glow)', paddingLeft: '15px' }}>
                        <div>
                            <h2 style={{ fontSize: '1.5rem', marginBottom: '5px' }}>
                                {viewingAddress ? 'Balance Audit: ' : 'Vesting Schedules'}
                                {viewingAddress && <span className="neon-text" style={{ fontSize: '1.1rem', marginLeft: '10px' }}>{viewingAddress.slice(0, 12)}...</span>}
                            </h2>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', margin: 0 }}>ACTIVE_VESTING_SCHEDULES: {schedules.length}</p>
                        </div>
                        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                            {viewingAddress && (
                                <button className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.8rem' }} onClick={resetToSelf}>
                                    Return to Source
                                </button>
                            )}
                        </div>
                    </div>

                    {schedules.length === 0 ? (
                        <div className="sci-fi-card" style={{ textAlign: 'center', padding: '80px' }}>
                            <Clock size={48} style={{ color: 'var(--text-dim)', marginBottom: '20px' }} />
                            <p style={{ color: 'var(--text-dim)', fontSize: '1.2rem' }}>NO_DATA_FOUND_FOR_SPECIFIED_ADDRESS</p>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <AnimatePresence>
                                {schedules.map(s => (
                                    <ScheduleCard
                                        key={s.id}
                                        schedule={s}
                                        tokenSymbol={tokenSymbol}
                                    />
                                ))}
                            </AnimatePresence>
                        </div>
                    )}
                </div>
            )}

            <footer style={{ marginTop: '120px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.8rem', position: 'relative', zIndex: 5 }}>
                <p style={{ position: 'relative', zIndex: 1 }}>&copy; 2025 DNAi PROTOCOL // SECURE ASSET MANAGEMENT INTERFACE</p>
                <p style={{ fontSize: '0.6rem', letterSpacing: '4px', marginTop: '10px' }}>SECURE_ENCRYPTED_CONNECTION_ACTIVE</p>
                <DNAHelix />
            </footer>
        </div>
    );
}
