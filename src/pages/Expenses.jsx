import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Pencil,
  PiggyBank,
  Plus,
  ReceiptIndianRupee,
  Trash2,
} from 'lucide-react';
import AppIcon from '../components/AppIcon';
import EmptyState from '../components/EmptyState';
import { ConfirmDialog, Modal } from '../components/Modal';
import PageHeader from '../components/PageHeader';
import Select from '../components/Select';
import { useApp } from '../state/AppContext';
import {
  cashflowTrend,
  categoryBreakdown,
  monthTransactions,
  monthlySummary,
} from '../lib/calculations';
import {
  COLORS,
  getCurrency,
  getTxnCategories,
  getTxnCategory,
} from '../lib/constants';
import {
  addMonths,
  dayLabel,
  formatLongDate,
  formatMonthLabel,
  isValidISODate,
  monthOf,
} from '../lib/dates';
import { formatCurrency, formatPercent, parseAmount } from '../lib/format';
import { createId } from '../lib/id';
import { useToday } from '../lib/useToday';

const EXPENSE_COLOR = '#FF8A75';
const INCOME_COLOR = '#3DD9BC';
const ALL_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'expense', label: 'Expenses' },
  { id: 'income', label: 'Income' },
];

function TransactionForm({
  open,
  transaction,
  defaultType,
  currency,
  today,
  onClose,
  onSave,
  onDelete,
}) {
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('food');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const editing = Boolean(transaction);
  const currencyMeta = getCurrency(currency);
  const categories = getTxnCategories(type);

  useEffect(() => {
    if (!open) return;
    const initialType = transaction?.type ?? defaultType ?? 'expense';
    setType(initialType);
    setAmount(transaction ? String(transaction.amount) : '');
    setCategory(transaction?.category ?? getTxnCategories(initialType)[0].id);
    setDate(transaction?.date ?? today);
    setNote(transaction?.note ?? '');
    setErrors({});
  }, [open, transaction, defaultType, today]);

  const changeType = (nextType) => {
    setType(nextType);
    const nextCategories = getTxnCategories(nextType);
    if (!nextCategories.some((item) => item.id === category)) {
      setCategory(nextCategories[0].id);
    }
    if (errors.category) setErrors((current) => ({ ...current, category: undefined }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    const parsedAmount = parseAmount(amount);
    const cleanNote = note.trim();
    if (parsedAmount === null) {
      nextErrors.amount = 'Enter an amount above 0 with up to 2 decimal places.';
    }
    if (!categories.some((item) => item.id === category)) {
      nextErrors.category = 'Pick a category.';
    }
    if (!isValidISODate(date)) nextErrors.date = 'Pick a real date.';
    if (cleanNote.length > 120) nextErrors.note = 'Keep the note under 120 characters.';

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    onSave({ type, amount: parsedAmount, category, date, note: cleanNote });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit transaction' : 'Add transaction'}
      description={
        editing
          ? 'Fix an amount, change the category, or move it to another day.'
          : 'Log money in or money out. Small entries add up to a clear picture.'
      }
      size="md"
      closeOnBackdrop={false}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <fieldset>
          <legend className="field-label">Type</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'expense', label: 'Expense', Icon: ArrowUpRight, color: EXPENSE_COLOR },
              { id: 'income', label: 'Income', Icon: ArrowDownLeft, color: INCOME_COLOR },
            ].map((option) => {
              const selected = type === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => changeType(option.id)}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-extrabold transition ${
                    selected
                      ? 'border-line text-on-accent shadow-pop-sm'
                      : 'border-line-soft bg-surface-2 text-soft hover:border-line hover:text-ink'
                  }`}
                  style={selected ? { background: option.color } : undefined}
                >
                  <option.Icon size={18} strokeWidth={2.6} aria-hidden="true" />
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="txn-amount" className="field-label">
            Amount
          </label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-extrabold text-soft"
            >
              {currencyMeta.symbol}
            </span>
            <input
              id="txn-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              className="input pl-10 text-lg font-extrabold tabular-nums"
              placeholder="0"
              value={amount}
              data-autofocus
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'txn-amount-error' : 'txn-amount-hint'}
              onChange={(event) => {
                setAmount(event.target.value);
                if (errors.amount) setErrors((current) => ({ ...current, amount: undefined }));
              }}
            />
          </div>
          {errors.amount ? (
            <p id="txn-amount-error" className="field-error" role="alert">
              <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              {errors.amount}
            </p>
          ) : (
            <p id="txn-amount-hint" className="field-hint">
              Amounts are shown in {currency} ({currencyMeta.label}).
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="txn-category" className="field-label">
              Category
            </label>
            <Select
              id="txn-category"
              value={category}
              aria-invalid={Boolean(errors.category)}
              onChange={(event) => {
                setCategory(event.target.value);
                if (errors.category) setErrors((current) => ({ ...current, category: undefined }));
              }}
            >
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
            {errors.category ? (
              <p className="field-error" role="alert">
                {errors.category}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="txn-date" className="field-label">
              Date
            </label>
            <input
              id="txn-date"
              type="date"
              className="input"
              value={date}
              min="1900-01-01"
              max="2200-12-31"
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'txn-date-error' : undefined}
              onChange={(event) => {
                setDate(event.target.value);
                if (errors.date) setErrors((current) => ({ ...current, date: undefined }));
              }}
            />
            {errors.date ? (
              <p id="txn-date-error" className="field-error" role="alert">
                <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
                {errors.date}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="txn-note" className="field-label">
            Note <span className="font-medium text-soft">(optional)</span>
          </label>
          <input
            id="txn-note"
            type="text"
            className="input"
            placeholder="e.g. Lunch with the team"
            value={note}
            maxLength={140}
            autoComplete="off"
            aria-invalid={Boolean(errors.note)}
            aria-describedby={errors.note ? 'txn-note-error' : undefined}
            onChange={(event) => {
              setNote(event.target.value);
              if (errors.note) setErrors((current) => ({ ...current, note: undefined }));
            }}
          />
          {errors.note ? (
            <p id="txn-note-error" className="field-error" role="alert">
              <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              {errors.note}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 border-t-2 border-line-soft pt-5 sm:flex-row sm:items-center sm:justify-between">
          {editing ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm self-start text-negative sm:self-auto"
              onClick={() => onDelete?.(transaction)}
            >
              <Trash2 size={16} strokeWidth={2.4} aria-hidden="true" />
              Delete transaction
            </button>
          ) : (
            <span className="hidden sm:block" />
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {editing ? 'Save transaction' : 'Add transaction'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function CategoryTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border-2 border-line bg-surface px-3 py-2 text-xs text-ink shadow-pop-sm">
      <p className="font-extrabold">{item.label}</p>
      <p className="mt-0.5 font-semibold tabular-nums">
        {formatCurrency(item.amount, currency)} · {formatPercent(item.percent)} of spending
      </p>
    </div>
  );
}

function CashflowTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border-2 border-line bg-surface px-3 py-2 text-xs text-ink shadow-pop-sm">
      <p className="font-extrabold">{row.fullLabel}</p>
      <p className="mt-1 flex items-center gap-1.5 font-semibold tabular-nums">
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 rounded-full border border-line"
          style={{ background: INCOME_COLOR }}
        />
        Income: {formatCurrency(row.income, currency)}
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 font-semibold tabular-nums">
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 rounded-full border border-line"
          style={{ background: EXPENSE_COLOR }}
        />
        Expenses: {formatCurrency(row.expense, currency)}
      </p>
    </div>
  );
}

function SummaryCell({ icon: Icon, color, label, value, detail, detailTone, className = '' }) {
  return (
    <div className={`p-5 sm:p-6 ${className}`}>
      <div className="flex items-center gap-2.5">
        <span
          className="grid h-9 w-9 flex-none place-items-center rounded-xl border-2 border-line text-on-accent"
          style={{ background: color }}
        >
          <Icon size={17} strokeWidth={2.5} aria-hidden="true" />
        </span>
        <p className="text-sm font-extrabold">{label}</p>
      </div>
      <p className="mt-3 break-words text-[1.65rem] font-extrabold leading-none tracking-[-0.035em] tabular-nums sm:text-[1.8rem]">
        {value}
      </p>
      <p className={`mt-2 text-xs font-semibold leading-relaxed ${detailTone ?? 'text-soft'}`}>
        {detail}
      </p>
    </div>
  );
}

export default function Expenses() {
  const {
    data,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    notify,
  } = useApp();
  const today = useToday();
  const reduceMotion = useReducedMotion();
  const currency = data.settings.currency;
  const currentMonth = monthOf(today);
  const [monthKey, setMonthKey] = useState(currentMonth);
  const [typeFilter, setTypeFilter] = useState('all');
  const [txnModal, setTxnModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const hasAnyTransactions = data.transactions.length > 0;
  const canGoNext = monthKey < currentMonth;

  const monthTxns = useMemo(
    () => monthTransactions(data.transactions, monthKey),
    [data.transactions, monthKey],
  );
  const summary = useMemo(
    () => monthlySummary(data.transactions, monthKey),
    [data.transactions, monthKey],
  );
  const breakdown = useMemo(
    () => categoryBreakdown(data.transactions, monthKey),
    [data.transactions, monthKey],
  );
  const trend = useMemo(
    () => cashflowTrend(data.transactions, monthKey, 6),
    [data.transactions, monthKey],
  );

  const donutData = useMemo(
    () =>
      breakdown.map((item) => {
        const meta = getTxnCategory('expense', item.category);
        return {
          ...item,
          id: item.category,
          label: meta.label,
          color: COLORS[meta.color],
        };
      }),
    [breakdown],
  );

  const trendData = useMemo(
    () =>
      trend.map((item) => ({
        ...item,
        label: formatMonthLabel(item.monthKey, true),
        fullLabel: formatMonthLabel(item.monthKey),
      })),
    [trend],
  );
  const hasTrendData = trend.some((item) => item.count > 0);

  const counts = useMemo(
    () => ({
      all: monthTxns.length,
      income: monthTxns.filter((item) => item.type === 'income').length,
      expense: monthTxns.filter((item) => item.type === 'expense').length,
    }),
    [monthTxns],
  );

  const visibleTransactions = useMemo(
    () =>
      monthTxns
        .filter((item) => typeFilter === 'all' || item.type === typeFilter)
        .sort(
          (left, right) =>
            right.date.localeCompare(left.date) ||
            right.createdAt.localeCompare(left.createdAt),
        ),
    [monthTxns, typeFilter],
  );

  const openCreate = (type = 'expense') => setTxnModal({ transaction: null, defaultType: type });

  const handleSave = (draft) => {
    if (txnModal?.transaction) {
      updateTransaction({ ...txnModal.transaction, ...draft });
      notify('Transaction updated.');
    } else {
      addTransaction({
        ...draft,
        id: createId('txn'),
        createdAt: new Date().toISOString(),
      });
      notify(draft.type === 'income' ? 'Income added.' : 'Expense added.');
    }
    setMonthKey(monthOf(draft.date));
    setTxnModal(null);
  };

  const handleFormDelete = (transaction) => {
    setTxnModal(null);
    setDeleteTarget(transaction);
  };

  const shiftMonth = (amount) => setMonthKey((current) => addMonths(current, amount));

  const chartDescription = donutData
    .map((item) => `${item.label} ${formatCurrency(item.amount, currency)}`)
    .join(', ');

  return (
    <div>
      <PageHeader
        title="Money"
        subtitle="Know where it goes. Keep more of what you earn."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => openCreate('expense')}>
            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
            Add transaction
          </button>
        }
      >
        {hasAnyTransactions ? (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="icon-btn icon-btn-bordered h-10 w-10"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                title="Previous month"
              >
                <ChevronLeft size={19} strokeWidth={2.5} aria-hidden="true" />
              </button>
              <p
                className="min-w-[152px] text-center text-base font-extrabold tracking-[-0.015em]"
                aria-live="polite"
              >
                {formatMonthLabel(monthKey)}
              </p>
              <button
                type="button"
                className="icon-btn icon-btn-bordered h-10 w-10"
                onClick={() => shiftMonth(1)}
                disabled={!canGoNext}
                aria-label="Next month"
                title={canGoNext ? 'Next month' : 'No months beyond this one'}
              >
                <ChevronRight size={19} strokeWidth={2.5} aria-hidden="true" />
              </button>
              {monthKey !== currentMonth ? (
                <button
                  type="button"
                  className="btn btn-sm ml-1"
                  onClick={() => setMonthKey(currentMonth)}
                >
                  This month
                </button>
              ) : null}
            </div>

            <div
              className="inline-flex w-fit items-center gap-1 rounded-full border-2 border-line bg-surface-2 p-1"
              role="group"
              aria-label="Filter transactions in this month"
            >
              {ALL_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  className="tab-pill"
                  aria-pressed={typeFilter === filter.id}
                  onClick={() => setTypeFilter(filter.id)}
                >
                  {filter.label}
                  <span className="tabular-nums opacity-70">({counts[filter.id]})</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </PageHeader>

      {!hasAnyTransactions ? (
        <div className="card">
          <EmptyState
            icon={ReceiptIndianRupee}
            title="See where your money goes"
            description="Log your first income or expense. Daymark turns it into a monthly summary, a spending breakdown and a six-month cash-flow chart."
            tone="mint"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openCreate('expense')}
              >
                <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                Add your first transaction
              </button>
            }
          />
        </div>
      ) : (
        <div className="space-y-5">
          <section
            className="card grid overflow-hidden sm:grid-cols-3"
            aria-label={`${formatMonthLabel(monthKey)} summary`}
          >
            <SummaryCell
              icon={ArrowDownLeft}
              color={INCOME_COLOR}
              label="Income"
              value={formatCurrency(summary.income, currency)}
              detail={`${counts.income} income entr${counts.income === 1 ? 'y' : 'ies'} this month`}
            />
            <SummaryCell
              icon={ArrowUpRight}
              color={EXPENSE_COLOR}
              label="Expenses"
              value={formatCurrency(summary.expense, currency)}
              detail={`${counts.expense} expense entr${counts.expense === 1 ? 'y' : 'ies'} this month`}
              className="border-t-2 border-line sm:border-l-2 sm:border-t-0"
            />
            <SummaryCell
              icon={PiggyBank}
              color={summary.net >= 0 ? '#FFD43B' : EXPENSE_COLOR}
              label={summary.net >= 0 ? 'Net saved' : 'Over budget'}
              value={formatCurrency(summary.net, currency)}
              detail={
                summary.income > 0
                  ? summary.net >= 0
                    ? `${formatPercent(summary.savingsRate)} of income stayed with you`
                    : `Spending is ${formatPercent(Math.abs(summary.savingsRate))} of income`
                  : summary.expense > 0
                    ? 'No income logged for this month'
                    : 'Nothing logged for this month yet'
              }
              detailTone={summary.net < 0 ? 'text-negative' : undefined}
              className="border-t-2 border-line sm:border-l-2 sm:border-t-0"
            />
          </section>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <section className="card overflow-hidden" aria-labelledby="spending-heading">
              <div className="border-b-2 border-line p-5 sm:px-6 sm:py-5">
                <h2 id="spending-heading" className="text-xl font-extrabold tracking-[-0.025em]">
                  Where it went
                </h2>
                <p className="mt-1 text-sm font-medium text-soft">
                  Spending by category in {formatMonthLabel(monthKey, true)}
                </p>
              </div>
              {donutData.length ? (
                <div className="grid gap-3 p-5 sm:grid-cols-[minmax(0,210px)_minmax(0,1fr)] sm:items-center sm:gap-5 sm:p-6">
                  <div
                    className="relative mx-auto h-[210px] w-full max-w-[220px]"
                    role="img"
                    aria-label={`Spending by category for ${formatMonthLabel(monthKey)}: ${chartDescription}`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="amount"
                          nameKey="label"
                          innerRadius="64%"
                          outerRadius="90%"
                          paddingAngle={2.5}
                          cornerRadius={5}
                          stroke="var(--surface)"
                          strokeWidth={2}
                          isAnimationActive={!reduceMotion}
                          animationDuration={650}
                        >
                          {donutData.map((entry) => (
                            <Cell key={entry.id} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<CategoryTooltip currency={currency} />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-[11px] font-bold text-soft">Spent</span>
                      <span className="mt-0.5 text-lg font-extrabold tracking-[-0.025em] tabular-nums">
                        {formatCurrency(summary.expense, currency, { compact: true })}
                      </span>
                    </div>
                  </div>

                  <ul className="min-w-0 space-y-3" aria-label="Spending by category">
                    {donutData.map((item) => (
                      <li key={item.id} className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 flex-none rounded-full border border-line"
                            style={{ background: item.color }}
                          />
                          <span className="min-w-0 flex-1 truncate text-sm font-bold">{item.label}</span>
                          <span className="flex-none text-sm font-extrabold tabular-nums">
                            {formatCurrency(item.amount, currency)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 pl-[22px]">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${Math.max(4, item.percent)}%`, background: item.color }}
                            />
                          </div>
                          <span className="w-9 flex-none text-right text-[11px] font-bold tabular-nums text-soft">
                            {formatPercent(item.percent)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <EmptyState
                  icon={ReceiptIndianRupee}
                  title="No spending logged yet"
                  description={`When you add an expense in ${formatMonthLabel(monthKey)}, its category shows up here.`}
                  tone="coral"
                  action={
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => openCreate('expense')}
                    >
                      <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                      Add an expense
                    </button>
                  }
                />
              )}
            </section>

            <section className="card overflow-hidden" aria-labelledby="trend-heading">
              <div className="flex flex-col gap-3 border-b-2 border-line p-5 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-5">
                <div>
                  <h2 id="trend-heading" className="text-xl font-extrabold tracking-[-0.025em]">
                    Six-month flow
                  </h2>
                  <p className="mt-1 text-sm font-medium text-soft">
                    Income vs expenses through {formatMonthLabel(monthKey)}
                  </p>
                </div>
                <div className="flex flex-none items-center gap-4 text-xs font-bold text-soft">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-md border border-line"
                      style={{ background: INCOME_COLOR }}
                    />
                    Income
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-md border border-line"
                      style={{ background: EXPENSE_COLOR }}
                    />
                    Expenses
                  </span>
                </div>
              </div>

              {hasTrendData ? (
                <div className="p-4 pt-5 sm:p-6 sm:pt-5">
                  <div
                    className="h-[260px] w-full min-w-0"
                    role="img"
                    aria-label={`Income and expenses from ${formatMonthLabel(trend[0].monthKey)} to ${formatMonthLabel(
                      trend[trend.length - 1].monthKey,
                    )}: ${trendData
                      .map(
                        (item) =>
                          `${item.fullLabel} income ${formatCurrency(item.income, currency)} and expenses ${formatCurrency(item.expense, currency)}`,
                      )
                      .join('; ')}`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={trendData}
                        barGap={4}
                        margin={{ top: 8, right: 4, left: -10, bottom: 0 }}
                      >
                        <CartesianGrid
                          vertical={false}
                          stroke="var(--line-soft)"
                          strokeDasharray="3 5"
                        />
                        <XAxis
                          dataKey="label"
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: 'var(--ink-soft)', fontSize: 11, fontWeight: 700 }}
                        />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          width={58}
                          tick={{ fill: 'var(--ink-soft)', fontSize: 10, fontWeight: 700 }}
                          tickFormatter={(value) =>
                            formatCurrency(Number(value), currency, { compact: true })
                          }
                        />
                        <Tooltip
                          cursor={{ fill: 'var(--surface-2)' }}
                          content={<CashflowTooltip currency={currency} />}
                        />
                        <Bar
                          dataKey="income"
                          fill={INCOME_COLOR}
                          radius={[6, 6, 0, 0]}
                          maxBarSize={22}
                          isAnimationActive={!reduceMotion}
                          animationDuration={700}
                        />
                        <Bar
                          dataKey="expense"
                          fill={EXPENSE_COLOR}
                          radius={[6, 6, 0, 0]}
                          maxBarSize={22}
                          isAnimationActive={!reduceMotion}
                          animationDuration={700}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={PiggyBank}
                  title="No flow to chart yet"
                  description="Add some income or an expense and a six-month view will build itself here."
                  tone="sky"
                />
              )}
            </section>
          </div>

          <section className="card overflow-hidden" aria-labelledby="transactions-heading">
            <div className="flex flex-col gap-3 border-b-2 border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
              <div>
                <h2 id="transactions-heading" className="text-xl font-extrabold tracking-[-0.025em]">
                  Transactions
                </h2>
                <p className="mt-1 text-sm font-medium text-soft">
                  {visibleTransactions.length} of {monthTxns.length} shown in {formatMonthLabel(monthKey)}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary w-fit"
                onClick={() => openCreate('expense')}
              >
                <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                Add transaction
              </button>
            </div>

            {visibleTransactions.length ? (
              <ul aria-label={`Transactions in ${formatMonthLabel(monthKey)}`}>
                {visibleTransactions.map((transaction) => {
                  const meta = getTxnCategory(transaction.type, transaction.category);
                  const isIncome = transaction.type === 'income';
                  return (
                    <li key={transaction.id} className="sheet-row">
                      <div className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                        <span
                          className="grid h-11 w-11 flex-none place-items-center rounded-2xl border-2 border-line text-on-accent"
                          style={{ background: COLORS[meta.color] }}
                        >
                          <AppIcon name={meta.icon} size={19} strokeWidth={2.4} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="min-w-0 break-words text-sm font-bold leading-snug">
                              {transaction.note || meta.label}
                            </p>
                            <p
                              className={`flex-none text-sm font-extrabold tabular-nums sm:text-[0.95rem] ${
                                isIncome ? 'text-positive' : 'text-negative'
                              }`}
                            >
                              {isIncome ? '+' : '−'}
                              {formatCurrency(transaction.amount, currency)}
                            </p>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <p className="min-w-0 truncate text-xs font-semibold text-soft">
                              {meta.label} · {dayLabel(transaction.date, today)}
                            </p>
                            <div className="-my-1 -mr-2 flex flex-none items-center gap-0.5">
                              <button
                                type="button"
                                className="icon-btn h-9 w-9"
                                onClick={() => setTxnModal({ transaction, defaultType: transaction.type })}
                                aria-label={`Edit transaction ${transaction.note || meta.label}`}
                                title="Edit transaction"
                              >
                                <Pencil size={15} strokeWidth={2.3} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="icon-btn icon-btn-danger h-9 w-9"
                                onClick={() => setDeleteTarget(transaction)}
                                aria-label={`Delete transaction ${transaction.note || meta.label}`}
                                title="Delete transaction"
                              >
                                <Trash2 size={15} strokeWidth={2.3} aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={ReceiptIndianRupee}
                title={
                  monthTxns.length
                    ? 'Nothing matches that filter'
                    : `No transactions in ${formatMonthLabel(monthKey)} yet`
                }
                description={
                  monthTxns.length
                    ? 'Switch the filter back to All to see everything logged this month.'
                    : 'Add an income or expense for this month and it will appear here.'
                }
                tone="sky"
                action={
                  monthTxns.length ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setTypeFilter('all')}
                    >
                      Show all transactions
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => openCreate('expense')}
                    >
                      <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                      Add transaction
                    </button>
                  )
                }
              />
            )}
          </section>
        </div>
      )}

      <TransactionForm
        open={Boolean(txnModal)}
        transaction={txnModal?.transaction ?? null}
        defaultType={txnModal?.defaultType ?? 'expense'}
        currency={currency}
        today={today}
        onClose={() => setTxnModal(null)}
        onSave={handleSave}
        onDelete={handleFormDelete}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteTransaction(deleteTarget.id);
          notify('Transaction deleted.');
        }}
        title="Delete this transaction?"
        description={
          deleteTarget
            ? `${deleteTarget.note || getTxnCategory(deleteTarget.type, deleteTarget.category).label} · ${formatCurrency(
                deleteTarget.amount,
                currency,
              )} on ${formatLongDate(deleteTarget.date)} will be removed from this device. This can’t be undone.`
            : ''
        }
        confirmLabel="Delete transaction"
      />
    </div>
  );
}
