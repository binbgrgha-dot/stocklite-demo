class StockLiteBridge {
  constructor() {
    this.ready = false;
    this.api = {};
  }

  async init() {
    if (typeof createStockLiteModule !== "function") {
      throw new Error("Modul WebAssembly belum tersedia. Jalankan proses build terlebih dahulu.");
    }
    this.module = await createStockLiteModule();
    const wrap = (name, returnType, argTypes) => this.module.cwrap(name, returnType, argTypes);
    this.api = {
      init: wrap("stok_init", "number", []),
      add: wrap("stok_add", "number", ["string","string","string","number","number","number"]),
      edit: wrap("stok_edit", "number", ["number","string","string","number","number","number"]),
      remove: wrap("stok_delete", null, ["number"]),
      count: wrap("stok_count", "number", []),
      sort: wrap("stok_sort", null, []),
      status: wrap("stok_status", "number", ["number"]),
      findCode: wrap("stok_find_code", "number", ["string"]),
      transactionCount: wrap("stok_transaction_count", "number", []),
      processTransaction: wrap("stok_process_transaction", "number", ["number","number","number","string"]),
      restoreTransaction: wrap("stok_restore_transaction", "number", ["string","string","string","number","string"]),
      itemsJson: wrap("stok_get_items_json", "number", []),
      transactionsJson: wrap("stok_get_transactions_json", "number", []),
      summaryJson: wrap("stok_get_summary_json", "number", []),
      searchJson: wrap("stok_search_json", "number", ["string","number"]),
      attentionJson: wrap("stok_get_attention_json", "number", [])
    };
    this.api.init();
    this.ready = true;
  }

  readJson(fn) {
    if (!this.ready) return null;
    const pointer = fn();
    if (!pointer) return [];
    return JSON.parse(this.module.UTF8ToString(pointer));
  }

  getItems() { return this.readJson(this.api.itemsJson); }
  getTransactions() { return this.readJson(this.api.transactionsJson); }
  getSummary() { return this.readJson(this.api.summaryJson); }
  search(keyword, byCode) { return this.readJson(() => this.api.searchJson(keyword, byCode ? 1 : 0)); }
  getAttention() { return this.readJson(this.api.attentionJson); }
}

const bridge = new StockLiteBridge();
