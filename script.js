const date = document.querySelector(".date");
const balanceAmt = document.querySelector(".balance-amt");
const incomeAmt = document.querySelector(".income-amt");
const expensesAmt = document.querySelector(".expenses-amt");
const form = document.querySelector("form");
const typeInput = document.getElementById("transaction-type-input");
const expenseButton = document.getElementById("expense-form");
const incomeButton = document.getElementById("income-form");
const transactionList = document.querySelector(".list ul");
const categoryBreakdown = document.querySelector(".category-breakdown");
const categorySelect = document.getElementById("category");
const searchInput = document.getElementById("search-transaction");
const clearAllButton = document.getElementById("clear-all");
const filterButtons = [...document.querySelectorAll(".transaction-two button")];
const spendingCategories = ["food", "bills", "fun", "transport"];
const STORAGE_KEY = "spendly-transactions";

const today = new Date();
date.textContent = today.toLocaleDateString("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});
document.getElementById("date-input").textContent = today.toLocaleDateString(
  "en-US",
  {
    month: "short",
    day: "numeric",
    year: "numeric",
  },
);

const state = { transactions: loadTransactions(), filter: "all", search: "" };

function loadTransactions() {
  try {
    const savedTransactions = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]",
    );
    if (!Array.isArray(savedTransactions)) return [];

    return savedTransactions
      .filter((transaction) => {
        return (
          transaction &&
          (transaction.type === "income" || transaction.type === "expense") &&
          Number.isFinite(Number(transaction.amount)) &&
          Number(transaction.amount) >= 0 &&
          (transaction.type === "income" ||
            spendingCategories.includes(transaction.category))
        );
      })
      .map((transaction) => ({
        ...transaction,
        amount: Number(transaction.amount),
        description:
          typeof transaction.description === "string"
            ? transaction.description
            : "",
        category:
          typeof transaction.category === "string" ? transaction.category : "",
      }));
  } catch {
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
  } catch {
    // Keep the web usable if browser storage is unavailable.
  }
}

function setTransactionType(type) {
  typeInput.value = type;
  categorySelect.required = type === "expense";
  expenseButton.classList.toggle("selected", type === "expense");
  incomeButton.classList.toggle("selected", type === "income");
  expenseButton.setAttribute("aria-pressed", String(type === "expense"));
  incomeButton.setAttribute("aria-pressed", String(type === "income"));
}

expenseButton.addEventListener("click", () => setTransactionType("expense"));
incomeButton.addEventListener("click", () => setTransactionType("income"));

filterButtons.forEach((button) => {
  button.setAttribute("aria-pressed", String(button.id === state.filter));
  button.addEventListener("click", () => {
    state.filter = button.id;
    filterButtons.forEach((filterButton) => {
      filterButton.setAttribute(
        "aria-pressed",
        String(filterButton === button),
      );
    });
    renderTransactions();
  });
});

searchInput.addEventListener("input", () => {
  state.search = searchInput.value.trim().toLowerCase();
  renderTransactions();
});

clearAllButton.addEventListener("click", () => {
  state.transactions = [];
  saveTransactions();
  state.filter = "all";
  state.search = "";
  searchInput.value = "";
  filterButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.id === "all"));
  });
  updateSummary();
  renderTransactions();
  renderCategoryBreakdown();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(form);
  const data = Object.fromEntries(formData.entries());
  state.transactions.push({ ...data, amount: Number(data.ammount) });
  saveTransactions();

  updateSummary();
  renderTransactions();
  renderCategoryBreakdown();
  form.reset();
  setTransactionType("expense");
});

function updateSummary() {
  const totals = state.transactions.reduce(
    (result, transaction) => {
      result[transaction.type] += transaction.amount;
      return result;
    },
    { income: 0, expense: 0 },
  );

  balanceAmt.textContent = `$${(totals.income - totals.expense).toFixed(2)}`;
  incomeAmt.textContent = `$${totals.income.toFixed(2)}`;
  expensesAmt.textContent = `$${totals.expense.toFixed(2)}`;
}

function renderTransactions() {
  transactionList.replaceChildren();
  const filteredTransactions = state.transactions.filter((transaction) => {
    const matchesFilter =
      state.filter === "all" ||
      (state.filter === "income"
        ? transaction.type === "income"
        : transaction.category === state.filter);
    const searchableText =
      `${transaction.description || ""} ${transaction.category || ""} ${transaction.type}`.toLowerCase();
    return matchesFilter && searchableText.includes(state.search);
  });

  if (filteredTransactions.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "transaction-empty";
    emptyItem.textContent =
      state.transactions.length === 0
        ? "No transactions yet. Add one above to get started."
        : "No transactions match your search or filter.";
    transactionList.append(emptyItem);
    return;
  }

  filteredTransactions.forEach((transaction) => {
    const item = document.createElement("li");
    item.className = `transaction-item ${transaction.type}`;

    const details = document.createElement("div");
    const description = document.createElement("strong");
    description.textContent = transaction.description || transaction.category;
    const category = document.createElement("span");
    category.textContent = transaction.category || "Income";
    details.append(description, category);

    const amount = document.createElement("strong");
    const sign = transaction.type === "income" ? "+" : "−";
    amount.textContent = `${sign}$${transaction.amount.toFixed(2)}`;
    item.append(details, amount);
    transactionList.append(item);
  });
}

function renderCategoryBreakdown() {
  const totals = Object.fromEntries(
    spendingCategories.map((category) => [category, 0]),
  );
  state.transactions.forEach((transaction) => {
    if (
      transaction.type === "expense" &&
      Object.hasOwn(totals, transaction.category)
    ) {
      totals[transaction.category] += transaction.amount;
    }
  });

  const totalExpenses = Object.values(totals).reduce(
    (sum, amount) => sum + amount,
    0,
  );
  categoryBreakdown.replaceChildren();

  if (totalExpenses === 0) {
    const emptyMessage = document.createElement("li");
    emptyMessage.className = "category-empty";
    emptyMessage.textContent = "Add an expense to see your category breakdown.";
    categoryBreakdown.append(emptyMessage);
    return;
  }

  spendingCategories
    .map((category) => ({ category, amount: totals[category] }))
    .sort((a, b) => b.amount - a.amount)
    .forEach(({ category, amount }) => {
      const percentage = (amount / totalExpenses) * 100;
      const item = document.createElement("li");
      item.className = `category-row ${category}`;

      const heading = document.createElement("div");
      heading.className = "category-row-heading";
      const name = document.createElement("span");
      name.textContent = category[0].toUpperCase() + category.slice(1);
      const value = document.createElement("span");
      value.textContent = `$${amount.toFixed(2)} · ${percentage.toFixed(1)}%`;
      heading.append(name, value);

      const track = document.createElement("div");
      track.className = "category-bar-track";
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", `${name.textContent} spending`);
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", percentage.toFixed(1));
      const bar = document.createElement("div");
      bar.className = "category-bar";
      bar.style.width = `${percentage}%`;
      track.append(bar);

      item.append(heading, track);
      categoryBreakdown.append(item);
    });
}

updateSummary();
renderCategoryBreakdown();
renderTransactions();
