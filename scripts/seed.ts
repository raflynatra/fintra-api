// Placeholder secrets must be set before any `@/` import pulls in constants.
import "./_bootstrap-env";

import bcrypt from "bcrypt";

import { pool } from "@/configs/db";
import { logInfo, logError } from "@/configs/logger";

/**
 * Seeds a demo user with sample categories, accounts, transactions, and budgets
 * so the API has data to explore locally. Safe to re-run: it upserts the demo
 * user and clears out that user's previously seeded rows before inserting fresh
 * ones (system categories from migration 07 are left untouched).
 */

const SEED_USER_EMAIL = "demo@fintra.dev";
const SEED_USER_PASSWORD = "Password123!";
const SEED_USER_NAME = "Demo User";

/**
 * All amounts are in rupiah (IDR), the app's single implicit currency. Rupiah
 * has no practical sub-unit, so seeded values are whole thousands.
 *
 * Each expense category carries the range a single transaction falls in, how
 * many can occur per month, and its monthly budget — kept together so the
 * category name is written once and the budgets stay plausible against the
 * spend they're compared to.
 */
const ACCOUNT_CASH = "Cash";
const ACCOUNT_BANK = "Bank";
const ACCOUNT_EWALLET = "E-Wallet";

interface ExpenseProfile {
  min: number;
  max: number;
  perMonth: number;
  budget: number;
  /** Where this kind of spending is actually paid from. */
  account: string;
}

const EXPENSE_PROFILES: Record<string, ExpenseProfile> = {
  Groceries: {
    min: 50_000,
    max: 500_000,
    perMonth: 3,
    budget: 1_500_000,
    account: ACCOUNT_CASH,
  },
  Dining: {
    min: 25_000,
    max: 200_000,
    perMonth: 3,
    budget: 800_000,
    account: ACCOUNT_EWALLET,
  },
  Transport: {
    min: 15_000,
    max: 100_000,
    perMonth: 3,
    budget: 500_000,
    account: ACCOUNT_EWALLET,
  },
  // Budget sits near typical spend, so this category often lands close to or
  // over its limit — a realistic case for budget progress to show.
  Utilities: {
    min: 200_000,
    max: 800_000,
    perMonth: 2,
    budget: 700_000,
    account: ACCOUNT_BANK,
  },
  Rent: {
    min: 2_500_000,
    max: 2_500_000,
    perMonth: 1,
    budget: 2_500_000,
    account: ACCOUNT_BANK,
  },
  Entertainment: {
    min: 50_000,
    max: 300_000,
    perMonth: 2,
    budget: 500_000,
    account: ACCOUNT_EWALLET,
  },
};

const EXPENSE_CATEGORIES = Object.keys(EXPENSE_PROFILES);
const INCOME_CATEGORIES = ["Salary", "Business"];

const MONTHLY_SALARY = 8_000_000;
// Salary lands in the bank, so cash and the e-wallet are topped up from it each
// month — otherwise they'd only ever drain and go negative.
const MONTHLY_CASH_WITHDRAWAL = 1_000_000;
const MONTHLY_EWALLET_TOPUP = 1_000_000;
// An overall cap tighter than the sum of the per-category budgets.
const OVERALL_BUDGET = 6_000_000;
const FALLBACK_BUDGET = 500_000;

const ACCOUNTS: { name: string; type: string; initialBalance: number }[] = [
  { name: ACCOUNT_CASH, type: "cash", initialBalance: 500_000 },
  { name: ACCOUNT_BANK, type: "bank", initialBalance: 12_000_000 },
  { name: ACCOUNT_EWALLET, type: "ewallet", initialBalance: 250_000 },
];

interface SeededCategory {
  id: string;
  name: string;
  type: "income" | "expense";
}

interface SeededAccount {
  id: string;
  name: string;
}

async function seedUser(): Promise<string> {
  const passwordHash = await bcrypt.hash(SEED_USER_PASSWORD, 10);

  const result = await pool.query<{ id: string }>(
    `INSERT INTO users (email, name, password)
     VALUES ($1, $2, $3)
     ON CONFLICT (email)
     DO UPDATE SET name = EXCLUDED.name, password = EXCLUDED.password
     RETURNING id`,
    [SEED_USER_EMAIL, SEED_USER_NAME, passwordHash],
  );

  return result.rows[0].id;
}

async function seedCategories(userId: string): Promise<SeededCategory[]> {
  await pool.query(`DELETE FROM categories WHERE user_id = $1`, [userId]);

  const categories: SeededCategory[] = [];

  for (const name of INCOME_CATEGORIES) {
    const result = await pool.query<{ id: string }>(
      `INSERT INTO categories (user_id, name, type) VALUES ($1, $2, 'income') RETURNING id`,
      [userId, name],
    );
    categories.push({ id: result.rows[0].id, name, type: "income" });
  }

  for (const name of EXPENSE_CATEGORIES) {
    const result = await pool.query<{ id: string }>(
      `INSERT INTO categories (user_id, name, type) VALUES ($1, $2, 'expense') RETURNING id`,
      [userId, name],
    );
    categories.push({ id: result.rows[0].id, name, type: "expense" });
  }

  return categories;
}

async function seedAccounts(userId: string): Promise<SeededAccount[]> {
  // Transactions reference accounts with ON DELETE RESTRICT, so they have to go
  // first. seedTransactions re-runs this same delete harmlessly.
  await pool.query(`DELETE FROM transactions WHERE user_id = $1`, [userId]);
  await pool.query(`DELETE FROM accounts WHERE user_id = $1`, [userId]);

  const accounts: SeededAccount[] = [];

  for (const account of ACCOUNTS) {
    const result = await pool.query<{ id: string }>(
      `INSERT INTO accounts (user_id, name, type, initial_balance)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [userId, account.name, account.type, account.initialBalance],
    );
    accounts.push({ id: result.rows[0].id, name: account.name });
  }

  return accounts;
}

/** A rupiah amount within the range, rounded to the nearest thousand. */
function randomAmount(min: number, max: number): number {
  const value = Math.random() * (max - min) + min;
  return Math.round(value / 1000) * 1000;
}

function monthsAgo(count: number, dayOfMonth: number): Date {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - count);
  date.setDate(dayOfMonth);
  return date;
}

async function seedTransactions(
  userId: string,
  categories: SeededCategory[],
  accounts: SeededAccount[],
): Promise<void> {
  await pool.query(`DELETE FROM transactions WHERE user_id = $1`, [userId]);

  const income = categories.filter((category) => category.type === "income");
  const expense = categories.filter((category) => category.type === "expense");

  const byName = (name: string) =>
    accounts.find((account) => account.name === name)!;
  const bank = byName(ACCOUNT_BANK);
  const cash = byName(ACCOUNT_CASH);
  const eWallet = byName(ACCOUNT_EWALLET);

  const rows: {
    categoryId: string | null;
    accountId: string;
    toAccountId: string | null;
    type: "income" | "expense" | "transfer";
    amount: number;
    description: string;
    date: Date;
  }[] = [];

  for (let monthOffset = 2; monthOffset >= 0; monthOffset--) {
    const salary = income.find((category) => category.name === "Salary")!;
    rows.push({
      categoryId: salary.id,
      accountId: bank.id,
      toAccountId: null,
      type: "income",
      amount: MONTHLY_SALARY,
      description: "Monthly salary",
      date: monthsAgo(monthOffset, 1),
    });

    // Salary lands in the bank, so spread it to the accounts that get spent
    // from. Each transfer nets to zero across accounts overall.
    rows.push({
      categoryId: null,
      accountId: bank.id,
      toAccountId: cash.id,
      type: "transfer",
      amount: MONTHLY_CASH_WITHDRAWAL,
      description: "Monthly cash withdrawal",
      date: monthsAgo(monthOffset, 2),
    });

    rows.push({
      categoryId: null,
      accountId: bank.id,
      toAccountId: eWallet.id,
      type: "transfer",
      amount: MONTHLY_EWALLET_TOPUP,
      description: "Monthly e-wallet top-up",
      date: monthsAgo(monthOffset, 2),
    });

    for (const category of expense) {
      const profile = EXPENSE_PROFILES[category.name];
      if (!profile) continue;

      const transactionsForCategory =
        1 + Math.floor(Math.random() * profile.perMonth);

      for (let i = 0; i < transactionsForCategory; i++) {
        rows.push({
          categoryId: category.id,
          accountId: byName(profile.account).id,
          toAccountId: null,
          type: "expense",
          amount: randomAmount(profile.min, profile.max),
          description: `${category.name} expense`,
          date: monthsAgo(monthOffset, 3 + i * 7),
        });
      }
    }
  }

  for (const row of rows) {
    await pool.query(
      `INSERT INTO transactions (user_id, type, amount, category_id, account_id, to_account_id, description, date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        userId,
        row.type,
        row.amount,
        row.categoryId,
        row.accountId,
        row.toAccountId,
        row.description,
        row.date,
      ],
    );
  }

  logInfo(`Seeded ${rows.length} transactions`);
}

async function seedBudgets(
  userId: string,
  categories: SeededCategory[],
): Promise<void> {
  await pool.query(`DELETE FROM budgets WHERE user_id = $1`, [userId]);

  const expense = categories.filter((category) => category.type === "expense");
  const periodStart = new Date();
  periodStart.setDate(1);

  await pool.query(
    `INSERT INTO budgets (user_id, category_id, amount, period_start) VALUES ($1, NULL, $2, $3)`,
    [userId, OVERALL_BUDGET, periodStart],
  );

  for (const category of expense) {
    const amount = EXPENSE_PROFILES[category.name]?.budget ?? FALLBACK_BUDGET;
    await pool.query(
      `INSERT INTO budgets (user_id, category_id, amount, period_start) VALUES ($1, $2, $3, $4)`,
      [userId, category.id, amount, periodStart],
    );
  }

  logInfo(`Seeded ${expense.length + 1} budgets`);
}

async function main(): Promise<void> {
  const userId = await seedUser();
  logInfo(`Seeded user ${SEED_USER_EMAIL} (${userId})`);

  const categories = await seedCategories(userId);
  logInfo(`Seeded ${categories.length} categories`);

  const accounts = await seedAccounts(userId);
  logInfo(`Seeded ${accounts.length} accounts`);

  await seedTransactions(userId, categories, accounts);
  await seedBudgets(userId, categories);

  logInfo("Seed complete. Login with:");
  logInfo(`  email: ${SEED_USER_EMAIL}`);
  logInfo(`  password: ${SEED_USER_PASSWORD}`);

  await pool.end();
}

main().catch((error) => {
  logError("Seeding failed", error);
  process.exitCode = 1;
  pool.end().finally(() => process.exit(1));
});
