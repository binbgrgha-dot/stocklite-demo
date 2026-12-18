const app = {
  editingIndex: -1,

  formatCurrency(value) {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value || 0);
  },

  toast(message, error = false) {
    const node = document.createElement("div");
    node.className = `toast${error ? " error" : ""}`;
    node.textContent = message;
    document.getElementById("toastRegion").appendChild(node);
    setTimeout(() => node.remove(), 3200);
  },

  navigate(page) {
    document.querySelectorAll(".page").forEach(el => el.classList.toggle("active", el.id === page));
    document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.page === page));
    const titles = { dashboard: "Dashboard", inventaris: "Inventaris", transaksi: "Transaksi", riwayat: "Riwayat", pengaturan: "Pengaturan" };
    document.getElementById("pageTitle").textContent = titles[page];
    document.getElementById("sidebar").classList.remove("open");
  },

  render() {
    if (!bridge.ready) return;
    this.renderSummary();
    this.renderInventory();
    this.renderDashboard();
    this.renderHistory();
    this.renderTransactionOptions();
  },

  renderSummary() {
    const summary = bridge.getSummary();
    document.getElementById("totalProduk").textContent = summary.produk;
    document.getElementById("totalUnit").textContent = summary.unit;
    document.getElementById("stokMenipis").textContent = summary.menipis;
    document.getElementById("stokHabis").textContent = summary.habis;
  },

  statusFor(item) {
    if (item.stok === 0) return { text: "Habis", type: "empty" };
    if (item.stok <= item.stokMinimum) return { text: "Menipis", type: "low" };
    return { text: "Aman", type: "safe" };
  },

  renderInventory(itemsOverride) {
    const items = itemsOverride || bridge.getItems();
    const body = document.getElementById("inventoryBody");
    body.innerHTML = items.map((item, i) => {
      const status = this.statusFor(item);
      return `<tr><td>${i + 1}</td><td><strong>${this.escape(item.kode)}</strong></td><td>${this.escape(item.nama)}</td><td>${this.escape(item.kategori)}</td><td>${item.stok}</td><td>${item.stokMinimum}</td><td>${this.formatCurrency(item.harga)}</td><td><span class="badge ${status.type}">${status.text}</span></td><td><button class="action-button" data-edit="${i}" title="Edit">✎</button> <button class="action-button delete" data-delete="${i}" title="Hapus">⌫</button></td></tr>`;
    }).join("");
    document.getElementById("emptyInventory").classList.toggle("visible", items.length === 0);
  },

  renderDashboard() {
    const items = bridge.getItems();
    const attention = bridge.getAttention();
    document.getElementById("attentionList").innerHTML = attention.length ? attention.slice(0, 5).map(item => {
      const status = this.statusFor(item);
      return `<div class="attention-row"><div class="item-avatar">${this.escape(item.nama).slice(0, 2).toUpperCase()}</div><div class="row-main"><strong>${this.escape(item.nama)}</strong><span>${this.escape(item.kode)} · ${item.stok} unit</span></div><span class="badge ${status.type}">${status.text}</span></div>`;
    }).join("") : '<div class="empty-state visible"><h3>Semua stok aman</h3><p>Tidak ada barang yang perlu diperhatikan.</p></div>';
    const transactions = bridge.getTransactions().slice(-5).reverse();
    document.getElementById("recentTransactions").innerHTML = transactions.length ? transactions.map(transaction => {
      const masuk = transaction.jenis === "MASUK";
      return `<div class="activity-row"><div class="activity-icon ${masuk ? "in" : "out"}">${masuk ? "↓" : "↑"}</div><div class="row-main"><strong>${this.escape(transaction.nama)}</strong><span>${this.escape(transaction.kode)} · ${transaction.tanggal}</span></div><strong>${masuk ? "+" : "-"}${transaction.jumlah}</strong></div>`;
    }).join("") : '<div class="empty-state visible"><h3>Belum ada aktivitas</h3><p>Transaksi terbaru akan tampil di sini.</p></div>';
  },

  renderHistory() {
    const transactions = bridge.getTransactions().slice().reverse();
    document.getElementById("historyBody").innerHTML = transactions.map(transaction => {
      const masuk = transaction.jenis === "MASUK";
      return `<tr><td>#${transaction.id}</td><td>${this.escape(transaction.kode)}</td><td>${this.escape(transaction.nama)}</td><td><span class="badge ${masuk ? "safe" : "empty"}">${transaction.jenis}</span></td><td>${transaction.jumlah}</td><td>${this.escape(transaction.tanggal)}</td></tr>`;
    }).join("");
    document.getElementById("emptyHistory").classList.toggle("visible", transactions.length === 0);
  },

  renderTransactionOptions() {
    const items = bridge.getItems();
    const options = items.map(item => `<option value="${this.escape(item.kode)}">${this.escape(item.kode)} - ${this.escape(item.nama)}</option>`).join("");
    document.getElementById("inCode").innerHTML = options;
    document.getElementById("outCode").innerHTML = options;
  },

  persist() {
    const saved = StorageStore.save(bridge.getItems(), bridge.getTransactions());
    if (!saved) this.toast("Gagal menyimpan ke LocalStorage.", true);
  },

  processTransaction(masuk) {
    const prefix = masuk ? "in" : "out";
    const code = document.getElementById(`${prefix}Code`).value;
    const amount = Number(document.getElementById(`${prefix}Amount`).value);
    if (!code || amount <= 0) {
      this.toast("Pilih barang dan masukkan jumlah lebih dari nol.", true);
      return;
    }
    const index = bridge.api.findCode(code);
    if (index < 0) {
      this.toast("Barang tidak ditemukan.", true);
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const result = bridge.api.processTransaction(index, amount, masuk ? 1 : 0, today);
    if (result === -4) this.toast("Jumlah keluar melebihi stok tersedia.", true);
    else if (result === -2) this.toast("Jumlah transaksi harus lebih dari nol.", true);
    else if (result === -3) this.toast("Riwayat transaksi sudah penuh.", true);
    else if (result === -1) this.toast("Barang tidak ditemukan.", true);
    else {
      this.toast(masuk ? "Barang masuk berhasil dicatat." : "Barang keluar berhasil dicatat.");
      document.getElementById(`${prefix}Amount`).value = "";
      this.persist();
      this.render();
    }
  },

  openItemModal(index = -1) {
    this.editingIndex = index;
    const modal = document.getElementById("itemModal");
    if (index >= 0) {
      const item = bridge.getItems()[index];
      document.getElementById("itemModalTitle").textContent = "Edit Barang";
      document.getElementById("itemCode").value = item.kode;
      document.getElementById("itemCode").disabled = true;
      document.getElementById("itemName").value = item.nama;
      document.getElementById("itemCategory").value = item.kategori;
      document.getElementById("itemStock").value = item.stok;
      document.getElementById("itemMinimum").value = item.stokMinimum;
      document.getElementById("itemPrice").value = item.harga;
      document.getElementById("itemIndex").value = index;
    } else {
      document.getElementById("itemModalTitle").textContent = "Tambah Barang";
      document.getElementById("itemCode").disabled = false;
      document.getElementById("itemForm").reset();
      document.getElementById("itemCategory").value = "Umum";
      document.getElementById("itemStock").value = 0;
      document.getElementById("itemMinimum").value = 0;
      document.getElementById("itemPrice").value = 0;
      document.getElementById("itemIndex").value = -1;
    }
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  },

  closeItemModal() {
    const modal = document.getElementById("itemModal");
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  },

  escape(value) {
    const div = document.createElement("div");
    div.textContent = value == null ? "" : String(value);
    return div.innerHTML;
  },

  async start() {
    try {
      await bridge.init();
      const snapshot = StorageStore.load();
      snapshot.items.forEach(item => {
        bridge.api.add(item.kode, item.nama, item.kategori, item.stok, item.stokMinimum, item.harga);
      });
      snapshot.transactions.forEach(transaction => {
        bridge.api.restoreTransaction(transaction.kode, transaction.nama, transaction.jenis, transaction.jumlah, transaction.tanggal);
      });
      this.bindEvents();
      this.render();
    } catch (error) {
      console.error(error);
      this.toast(error.message, true);
    }
  },

  bindEvents() {
    document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => this.navigate(button.dataset.page)));
    document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => this.navigate(button.dataset.go)));
    document.getElementById("menuButton").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
    document.getElementById("addButton").addEventListener("click", () => this.openItemModal());
    document.getElementById("closeModal").addEventListener("click", () => this.closeItemModal());
    document.getElementById("itemModal").addEventListener("click", event => { if (event.target.id === "itemModal") this.closeItemModal(); });

    document.getElementById("itemForm").addEventListener("submit", event => {
      event.preventDefault();
      const index = Number(document.getElementById("itemIndex").value);
      const code = document.getElementById("itemCode").value.trim();
      const name = document.getElementById("itemName").value.trim();
      const category = document.getElementById("itemCategory").value.trim() || "Umum";
      const stock = Number(document.getElementById("itemStock").value);
      const minimum = Number(document.getElementById("itemMinimum").value);
      const price = Number(document.getElementById("itemPrice").value);
      if (!name) { this.toast("Nama barang wajib diisi.", true); return; }
      let result;
      if (index >= 0) {
        result = bridge.api.edit(index, name, category, stock, minimum, price);
        this.toast(result === 0 ? "Barang berhasil diperbarui." : "Data barang tidak valid.", result !== 0);
      } else {
        result = bridge.api.add(code, name, category, stock, minimum, price);
        if (result === -4) this.toast("Kode barang sudah digunakan.", true);
        else if (result === -3) this.toast("Kapasitas inventaris penuh.", true);
        else if (result === -2) this.toast("Data barang tidak valid.", true);
        else this.toast("Barang berhasil ditambahkan.");
      }
      if (result >= 0 || (index >= 0 && result === 0)) {
        this.closeItemModal();
        this.persist();
        this.render();
      }
    });

    document.getElementById("inventoryBody").addEventListener("click", event => {
      const editButton = event.target.closest("[data-edit]");
      const deleteButton = event.target.closest("[data-delete]");
      if (editButton) this.openItemModal(Number(editButton.dataset.edit));
      if (deleteButton) {
        const index = Number(deleteButton.dataset.delete);
        const item = bridge.getItems()[index];
        if (confirm(`Hapus ${item.nama}?`)) {
          bridge.api.remove(index);
          this.persist();
          this.render();
          this.toast("Barang berhasil dihapus.");
        }
      }
    });

    document.getElementById("sortButton").addEventListener("click", () => {
      bridge.api.sort();
      this.persist();
      this.renderInventory();
      this.toast("Inventaris diurutkan berdasarkan stok.");
    });

    document.getElementById("inventorySearch").addEventListener("input", event => {
      const keyword = event.target.value.trim();
      if (!keyword) { this.renderInventory(); return; }
      const byCode = document.getElementById("searchField").value === "code";
      this.renderInventory(bridge.search(keyword, byCode));
    });

    document.getElementById("searchField").addEventListener("change", () => {
      document.getElementById("inventorySearch").dispatchEvent(new Event("input"));
    });

    document.getElementById("inForm").addEventListener("submit", event => {
      event.preventDefault();
      this.processTransaction(true);
    });
    document.getElementById("outForm").addEventListener("submit", event => {
      event.preventDefault();
      this.processTransaction(false);
    });

    document.getElementById("resetButton").addEventListener("click", () => {
      if (!confirm("Hapus seluruh data barang dan riwayat transaksi?")) return;
      bridge.api.init();
      StorageStore.clear();
      this.render();
      this.toast("Semua data telah dihapus.");
    });
  }
};

window.addEventListener("DOMContentLoaded", () => app.start());
