const legacy = require('../../legacy/legacyLending');
Page({ data: { loans: [] }, onLoad() { this.setData({ loans: legacy.loans }); } });
