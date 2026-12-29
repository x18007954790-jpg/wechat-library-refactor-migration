// Loans page: rendering via loan-status; rules via shared service + wx storage cache.
const { createLendingSystem, serializeState, deserializeState } = require('../../services/lendingService');
Page({ data: { loans: [] },
  onLoad() { const raw = wx.getStorageSync('lending-v2');
    const system = createLendingSystem(raw ? deserializeState(raw) : undefined);
    this.system = system;
    this.setData({ loans: system.listLoans({ memberId: 'member-1' }) }); },
  persist() { wx.setStorageSync('lending-v2', serializeState(this.system.exportState())); } });
