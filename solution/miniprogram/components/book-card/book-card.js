Component({ properties: { book: Object, available: Number },
  methods: { onBorrow() { this.triggerEvent('borrow', { bookId: this.data.book.id }); } } });
