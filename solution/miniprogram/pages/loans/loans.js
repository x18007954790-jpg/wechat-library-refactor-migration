// Loans page: rendering via loan-status; rules via shared service +
// wx storage cache. Falls back to migrating the bundled v1 seed so
// the page is populated on first open.
const { createLendingSystem, migrateLegacyData, serializeState, deserializeState } =
  require('../../services/lendingService');
const seed = require('../../data/legacy-v1.json');

Page({
  data: { loans: [] },
  onLoad() {
    const raw = wx.getStorageSync('lending-v2');
    this.system = createLendingSystem(raw ? deserializeState(raw) : migrateLegacyData(seed));
    this.setData({ loans: this.system.listLoans({ memberId: 'member-1' }) });
  },
  persist() { wx.setStorageSync('lending-v2', serializeState(this.system.exportState())); },
});
