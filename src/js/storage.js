const StorageStore = {
  key: "stockLiteSnapshotV1",
  load() {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return { items: [], transactions: [] };
      const parsed = JSON.parse(raw);
      return {
        items: Array.isArray(parsed.items) ? parsed.items : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
      };
    } catch (error) {
      console.error("Snapshot rusak:", error);
      return { items: [], transactions: [] };
    }
  },
  save(items, transactions) {
    try {
      localStorage.setItem(this.key, JSON.stringify({ items, transactions }));
      return true;
    } catch (error) {
      console.error("Gagal menyimpan data:", error);
      return false;
    }
  },
  clear() {
    localStorage.removeItem(this.key);
  }
};
