Component({ properties: { loan: Object },
  methods: { onReturn() { this.triggerEvent('return', { loanId: this.data.loan.id }); },
    onRenew() { this.triggerEvent('renew', { loanId: this.data.loan.id }); } } });
