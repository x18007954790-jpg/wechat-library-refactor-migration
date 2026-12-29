Component({ properties: { book: Object, available: Number },
  methods: { onBorrow() { this.triggerEvent('borrow', { bookId: this.data.book.id }); },
    onReserve() { this.triggerEvent('reserve', { bookId: this.data.book.id }); } } });
