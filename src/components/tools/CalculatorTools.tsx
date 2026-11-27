import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeftRight, Plus, Trash2, Download, RefreshCw } from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { ToolShell } from '../common/ToolShell';
import { useApp } from '../../context/AppContext';
import { downloadText } from '../../utils/fileHelpers';

interface BudgetItem {
  id: string;
  label: string;
  amount: number;
}

const FALLBACK_RATES: Record<string, number> = {
  USD: 1,
  PKR: 278.5,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.6725,
  SAR: 3.75,
  INR: 84.1,
  CAD: 1.39,
  AUD: 1.52,
  TRY: 34.4,
  CNY: 7.18,
  JPY: 153.2,
  QAR: 3.64,
  KWD: 0.307,
};

const UNIT_GROUPS: Record<string, Record<string, number>> = {
  Length: {
    Meter: 1,
    Kilometer: 1000,
    Centimeter: 0.01,
    Millimeter: 0.001,
    Mile: 1609.344,
    Yard: 0.9144,
    Foot: 0.3048,
    Inch: 0.0254,
  },
  Weight: {
    Kilogram: 1,
    Gram: 0.001,
    Milligram: 0.000001,
    MetricTon: 1000,
    Pound: 0.45359237,
    Ounce: 0.0283495,
  },
  Area: {
    'Square Meter': 1,
    'Square Kilometer': 1_000_000,
    Hectare: 10000,
    Acre: 4046.8564,
    'Square Foot': 0.092903,
    Marla: 25.2929,
    Kanal: 505.857,
  },
  Volume: {
    Liter: 1,
    Milliliter: 0.001,
    'Cubic Meter': 1000,
    'US Gallon': 3.78541,
    Cup: 0.236588,
  },
  Speed: {
    'm/s': 1,
    'km/h': 0.277778,
    mph: 0.44704,
    Knots: 0.514444,
  },
  Time: {
    Second: 1,
    Minute: 60,
    Hour: 3600,
    Day: 86400,
    Week: 604800,
  },
};

export function CalculatorTools({ tool }: { tool: ToolDefinition }) {
  const { notify } = useApp();

  // Salary
  const [salaryAmount, setSalaryAmount] = useState(120000);
  const [salaryPeriod, setSalaryPeriod] = useState<'monthly' | 'annual' | 'hourly'>('monthly');
  const [hoursPerWeek, setHoursPerWeek] = useState(40);
  const [allowances, setAllowances] = useState(15000);
  const [taxRatePct, setTaxRatePct] = useState(10);

  // Budget
  const [monthlyIncome, setMonthlyIncome] = useState(150000);
  const [expenses, setExpenses] = useState<BudgetItem[]>(() => {
    try {
      const saved = localStorage.getItem('ss_budget_expenses_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      { id: '1', label: 'Housing / Rent', amount: 45000 },
      { id: '2', label: 'Groceries & Food', amount: 28000 },
      { id: '3', label: 'Utilities & Internet', amount: 12000 },
      { id: '4', label: 'Transport', amount: 10000 },
    ];
  });
  const [newExpName, setNewExpName] = useState('');
  const [newExpAmt, setNewExpAmt] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('ss_budget_expenses_v1', JSON.stringify(expenses));
    } catch {
      // ignore
    }
  }, [expenses]);

  // Percentage
  const [pctA1, setPctA1] = useState(15);
  const [pctB1, setPctB1] = useState(2400);
  const [pctA2, setPctA2] = useState(45);
  const [pctB2, setPctB2] = useState(180);
  const [pctA3, setPctA3] = useState(100);
  const [pctB3, setPctB3] = useState(135);
  const [pctBase4, setPctBase4] = useState(500);
  const [pctDelta4, setPctDelta4] = useState(20);

  // Age & Date Diff
  const [dob, setDob] = useState('1998-05-15');
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Loan
  const [loanPrincipal, setLoanPrincipal] = useState(1000000);
  const [loanRate, setLoanRate] = useState(11.5);
  const [loanMonths, setLoanMonths] = useState(36);

  // Profit/Loss
  const [costPrice, setCostPrice] = useState(1200);
  const [sellPrice, setSellPrice] = useState(1750);
  const [plQty, setPlQty] = useState(25);
  const [plOverhead, setPlOverhead] = useState(2500);

  // Currency
  const [curAmount, setCurAmount] = useState(100);
  const [curFrom, setCurFrom] = useState('USD');
  const [curTo, setCurTo] = useState('PKR');
  const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES);
  const [ratesSource, setRatesSource] = useState('Reference rates');
  const [loadingRates, setLoadingRates] = useState(false);

  const fetchRates = async () => {
    setLoadingRates(true);
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD');
      if (!res.ok) throw new Error('Network error');
      const data = await res.json();
      if (data && data.rates) {
        const subset: Record<string, number> = {};
        Object.keys(FALLBACK_RATES).forEach((k) => {
          subset[k] = data.rates[k] ?? FALLBACK_RATES[k];
        });
        setRates(subset);
        setRatesSource(`Live rates (${new Date().toLocaleDateString()})`);
        notify('Updated live exchange rates', 'success');
      }
    } catch {
      setRates(FALLBACK_RATES);
      setRatesSource('Offline fallback rates');
      notify('Using built-in offline reference rates', 'info');
    } finally {
      setLoadingRates(false);
    }
  };

  useEffect(() => {
    if (tool.id === 'calc-currency') {
      fetchRates();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool.id]);

  // Tax
  const [taxMode, setTaxMode] = useState<'sales' | 'income'>('sales');
  const [taxPrice, setTaxPrice] = useState(1000);
  const [salesTaxPct, setSalesTaxPct] = useState(18);
  const [taxDirection, setTaxDirection] = useState<'add' | 'extract'>('add');
  const [annualIncomeTaxInput, setAnnualIncomeTaxInput] = useState(1800000);

  // Unit Converter
  const [unitCategory, setUnitCategory] = useState<'Length' | 'Weight' | 'Temperature' | 'Area' | 'Volume' | 'Speed' | 'Time'>('Length');
  const [unitValue, setUnitValue] = useState(10);
  const [unitFrom, setUnitFrom] = useState('Kilometer');
  const [unitTo, setUnitTo] = useState('Mile');

  useEffect(() => {
    if (unitCategory === 'Temperature') {
      setUnitFrom('Celsius');
      setUnitTo('Fahrenheit');
    } else {
      const keys = Object.keys(UNIT_GROUPS[unitCategory]);
      setUnitFrom(keys[0]);
      setUnitTo(keys[1] || keys[0]);
    }
  }, [unitCategory]);

  const convertUnit = useMemo(() => {
    if (unitCategory === 'Temperature') {
      let celsius = unitValue;
      if (unitFrom === 'Fahrenheit') celsius = ((unitValue - 32) * 5) / 9;
      else if (unitFrom === 'Kelvin') celsius = unitValue - 273.15;

      if (unitTo === 'Fahrenheit') return (celsius * 9) / 5 + 32;
      if (unitTo === 'Kelvin') return celsius + 273.15;
      return celsius;
    }
    const table = UNIT_GROUPS[unitCategory];
    const fromFactor = table[unitFrom] || 1;
    const toFactor = table[unitTo] || 1;
    return (unitValue * fromFactor) / toFactor;
  }, [unitCategory, unitValue, unitFrom, unitTo]);

  const handleReset = () => {
    setSalaryAmount(0);
    setAllowances(0);
    setLoanPrincipal(0);
    setCostPrice(0);
    setSellPrice(0);
    setCurAmount(1);
    notify('Calculator values reset', 'info');
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300';
  const statCardCls = 'rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60';

  // Computations
  const salaryStats = useMemo(() => {
    let annualGross = salaryAmount;
    if (salaryPeriod === 'monthly') annualGross = salaryAmount * 12;
    else if (salaryPeriod === 'hourly') annualGross = salaryAmount * hoursPerWeek * 52;

    const totalAnnualGross = annualGross + allowances * 12;
    const annualTax = (totalAnnualGross * taxRatePct) / 100;
    const annualNet = totalAnnualGross - annualTax;

    return {
      annualGross: totalAnnualGross,
      annualNet,
      monthlyNet: annualNet / 12,
      biweeklyNet: annualNet / 26,
      weeklyNet: annualNet / 52,
      hourlyNet: annualNet / Math.max(1, hoursPerWeek * 52),
      annualTax,
    };
  }, [salaryAmount, salaryPeriod, hoursPerWeek, allowances, taxRatePct]);

  const loanSchedule = useMemo(() => {
    const P = Math.max(0, loanPrincipal);
    const r = Math.max(0, loanRate) / 12 / 100;
    const n = Math.max(1, loanMonths);
    const emi = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPayment = emi * n;
    const totalInterest = totalPayment - P;

    const rows: { month: number; payment: number; principal: number; interest: number; balance: number }[] = [];
    let balance = P;
    for (let m = 1; m <= Math.min(n, 120); m++) {
      const interest = balance * r;
      const principalPaid = emi - interest;
      balance = Math.max(0, balance - principalPaid);
      rows.push({ month: m, payment: emi, principal: principalPaid, interest, balance });
    }
    return { emi, totalPayment, totalInterest, rows };
  }, [loanPrincipal, loanRate, loanMonths]);

  const ageCalc = useMemo(() => {
    const birth = new Date(dob);
    const target = new Date(targetDate);
    if (Number.isNaN(birth.getTime()) || Number.isNaN(target.getTime()) || target < birth) return null;

    let years = target.getFullYear() - birth.getFullYear();
    let months = target.getMonth() - birth.getMonth();
    let days = target.getDate() - birth.getDate();

    if (days < 0) {
      months -= 1;
      const prevMonth = new Date(target.getFullYear(), target.getMonth(), 0);
      days += prevMonth.getDate();
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    const totalDays = Math.floor((target.getTime() - birth.getTime()) / 86400000);
    const nextBday = new Date(target.getFullYear(), birth.getMonth(), birth.getDate());
    if (nextBday <= target) nextBday.setFullYear(target.getFullYear() + 1);
    const daysToNext = Math.ceil((nextBday.getTime() - target.getTime()) / 86400000);

    return {
      years,
      months,
      days,
      totalDays,
      totalWeeks: Math.floor(totalDays / 7),
      totalHours: totalDays * 24,
      daysToNext,
      dayOfWeek: birth.toLocaleDateString('en-US', { weekday: 'long' }),
    };
  }, [dob, targetDate]);

  const dateDiffCalc = useMemo(() => {
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
    const from = s <= e ? s : e;
    const to = s <= e ? e : s;

    const totalDays = Math.round((to.getTime() - from.getTime()) / 86400000);
    let businessDays = 0;
    const cur = new Date(from);
    while (cur <= to) {
      const day = cur.getDay();
      if (day !== 0 && day !== 6) businessDays++;
      cur.setDate(cur.getDate() + 1);
    }

    return {
      totalDays,
      weeks: (totalDays / 7).toFixed(1),
      businessDays,
      weekendDays: totalDays + 1 - businessDays,
      hours: totalDays * 24,
    };
  }, [startDate, endDate]);

  return (
    <ToolShell tool={tool} onReset={handleReset}>
      {/* 1. Salary Calculator */}
      {tool.id === 'calc-salary' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label className={labelCls}>Base Salary Amount</label>
              <input
                type="number"
                value={salaryAmount}
                onChange={(e) => setSalaryAmount(Number(e.target.value))}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Input Period</label>
                <select
                  value={salaryPeriod}
                  onChange={(e) => setSalaryPeriod(e.target.value as typeof salaryPeriod)}
                  className={inputCls}
                >
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                  <option value="hourly">Hourly</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Hours / Week</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={hoursPerWeek}
                  onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Monthly Allowances</label>
                <input
                  type="number"
                  value={allowances}
                  onChange={(e) => setAllowances(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Deduction / Tax (%)</label>
                <input
                  type="number"
                  min={0}
                  max={80}
                  step={0.5}
                  value={taxRatePct}
                  onChange={(e) => setTaxRatePct(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {[
              { label: 'Net Monthly Take-Home', value: salaryStats.monthlyNet, highlight: true },
              { label: 'Net Annual Pay', value: salaryStats.annualNet },
              { label: 'Gross Annual Total', value: salaryStats.annualGross },
              { label: 'Annual Tax / Deductions', value: salaryStats.annualTax },
              { label: 'Bi-Weekly Net Pay', value: salaryStats.biweeklyNet },
              { label: 'Effective Net Hourly', value: salaryStats.hourlyNet },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border p-4 ${
                  item.highlight
                    ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                    : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50'
                }`}
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {item.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Monthly Budget Planner */}
      {tool.id === 'calc-budget' && (() => {
        const totalExp = expenses.reduce((sum, e) => sum + e.amount, 0);
        const remaining = monthlyIncome - totalExp;
        const savingsRate = monthlyIncome > 0 ? (remaining / monthlyIncome) * 100 : 0;

        return (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className={statCardCls}>
                <label className={labelCls}>Monthly Net Income</label>
                <input
                  type="number"
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Total Monthly Expenses</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {totalExp.toLocaleString()}
                </p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Remaining / Savings ({savingsRate.toFixed(1)}%)</p>
                <p
                  className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                    remaining >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {remaining.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-2.5 dark:border-slate-800"
                >
                  <span className="text-sm font-medium">{exp.label}</span>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      value={exp.amount}
                      onChange={(e) =>
                        setExpenses((prev) =>
                          prev.map((item) => (item.id === exp.id ? { ...item, amount: Number(e.target.value) } : item))
                        )
                      }
                      className="w-32 rounded border border-slate-300 px-2.5 py-1 text-right font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => setExpenses((prev) => prev.filter((item) => item.id !== exp.id))}
                      aria-label="Remove expense"
                      className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newExpName}
                onChange={(e) => setNewExpName(e.target.value)}
                placeholder="Expense category (e.g. Healthcare)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="number"
                value={newExpAmt}
                onChange={(e) => setNewExpAmt(e.target.value)}
                placeholder="Amount"
                className="w-36 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newExpName.trim()) return;
                  setExpenses((prev) => [
                    ...prev,
                    { id: String(Date.now()), label: newExpName.trim(), amount: Number(newExpAmt) || 0 },
                  ]);
                  setNewExpName('');
                  setNewExpAmt('');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  const csv = [
                    'Category,Amount',
                    ...expenses.map((e) => `"${e.label}",${e.amount}`),
                    `Income,${monthlyIncome}`,
                    `Remaining,${remaining}`,
                  ].join('\n');
                  downloadText(csv, 'monthly-budget-saeed-shah.csv', 'text/csv');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </button>
            </div>
          </div>
        );
      })()}

      {/* 3. Percentage Calculator */}
      {tool.id === 'calc-percentage' && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className={statCardCls}>
            <p className="mb-3 text-sm font-semibold">What is X% of Y?</p>
            <div className="flex items-center gap-2">
              <input type="number" value={pctA1} onChange={(e) => setPctA1(Number(e.target.value))} className={inputCls} />
              <span className="text-xs font-semibold">% of</span>
              <input type="number" value={pctB1} onChange={(e) => setPctB1(Number(e.target.value))} className={inputCls} />
            </div>
            <p className="mt-3 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
              {((pctA1 / 100) * pctB1).toLocaleString(undefined, { maximumFractionDigits: 4 })}
            </p>
          </div>

          <div className={statCardCls}>
            <p className="mb-3 text-sm font-semibold">X is what % of Y?</p>
            <div className="flex items-center gap-2">
              <input type="number" value={pctA2} onChange={(e) => setPctA2(Number(e.target.value))} className={inputCls} />
              <span className="text-xs font-semibold">of</span>
              <input type="number" value={pctB2} onChange={(e) => setPctB2(Number(e.target.value))} className={inputCls} />
            </div>
            <p className="mt-3 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
              {pctB2 !== 0 ? ((pctA2 / pctB2) * 100).toFixed(2) : '0'}%
            </p>
          </div>

          <div className={statCardCls}>
            <p className="mb-3 text-sm font-semibold">Percentage Change (From A to B)</p>
            <div className="flex items-center gap-2">
              <input type="number" value={pctA3} onChange={(e) => setPctA3(Number(e.target.value))} className={inputCls} />
              <span className="text-xs font-semibold">to</span>
              <input type="number" value={pctB3} onChange={(e) => setPctB3(Number(e.target.value))} className={inputCls} />
            </div>
            <p className="mt-3 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
              {pctA3 !== 0 ? (((pctB3 - pctA3) / pctA3) * 100).toFixed(2) : '0'}%
            </p>
          </div>

          <div className={statCardCls}>
            <p className="mb-3 text-sm font-semibold">Add / Subtract % (Markup or Discount)</p>
            <div className="flex items-center gap-2">
              <input type="number" value={pctBase4} onChange={(e) => setPctBase4(Number(e.target.value))} className={inputCls} />
              <span className="text-xs font-semibold">±</span>
              <input type="number" value={pctDelta4} onChange={(e) => setPctDelta4(Number(e.target.value))} className={inputCls} />
              <span className="text-xs font-semibold">%</span>
            </div>
            <div className="mt-3 flex gap-6 font-mono text-sm">
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                +{pctDelta4}%: {(pctBase4 * (1 + pctDelta4 / 100)).toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </span>
              <span className="font-bold text-amber-600 dark:text-amber-400">
                -{pctDelta4}%: {(pctBase4 * (1 - pctDelta4 / 100)).toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 4. Age Calculator */}
      {tool.id === 'calc-age' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Date of Birth</label>
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Age at Date</label>
              <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={inputCls} />
            </div>
          </div>

          {ageCalc ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-blue-600 bg-blue-50/70 p-4 sm:col-span-2 dark:border-blue-500 dark:bg-blue-950/30">
                <p className="text-xs font-medium text-slate-500">Exact Age</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
                  {ageCalc.years} yrs · {ageCalc.months} mos · {ageCalc.days} days
                </p>
                <p className="mt-1 text-xs text-slate-500">Born on a {ageCalc.dayOfWeek}</p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Total Days Lived</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{ageCalc.totalDays.toLocaleString()}</p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Next Birthday In</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{ageCalc.daysToNext} days</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-amber-600">Target date must be on or after date of birth.</p>
          )}
        </div>
      )}

      {/* 5. Date Difference */}
      {tool.id === 'calc-date-diff' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
            </div>
          </div>

          {dateDiffCalc && (
            <div className="grid gap-4 sm:grid-cols-4">
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Calendar Days</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{dateDiffCalc.totalDays.toLocaleString()}</p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Business Days (Mon–Fri)</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{dateDiffCalc.businessDays.toLocaleString()}</p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Weeks</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{dateDiffCalc.weeks}</p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Total Hours</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{dateDiffCalc.hours.toLocaleString()}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Loan & EMI Calculator */}
      {tool.id === 'calc-loan' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Loan Principal</label>
              <input
                type="number"
                value={loanPrincipal}
                onChange={(e) => setLoanPrincipal(Number(e.target.value))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Annual Interest Rate (%)</label>
              <input
                type="number"
                step={0.1}
                value={loanRate}
                onChange={(e) => setLoanRate(Number(e.target.value))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Tenure (Months)</label>
              <input
                type="number"
                min={1}
                max={480}
                value={loanMonths}
                onChange={(e) => setLoanMonths(Number(e.target.value))}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-blue-600 bg-blue-50/70 p-4 dark:border-blue-500 dark:bg-blue-950/30">
              <p className="text-xs text-slate-500">Monthly Payment (EMI)</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {loanSchedule.emi.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className={statCardCls}>
              <p className="text-xs text-slate-500">Total Interest Payable</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {loanSchedule.totalInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className={statCardCls}>
              <p className="text-xs text-slate-500">Total Repayment</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {loanSchedule.totalPayment.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          <div className="max-h-[300px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-right font-mono text-xs tabular-nums">
              <thead className="sticky top-0 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2 text-left">Month</th>
                  <th className="px-3 py-2">Payment</th>
                  <th className="px-3 py-2">Principal</th>
                  <th className="px-3 py-2">Interest</th>
                  <th className="px-3 py-2">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {loanSchedule.rows.map((r) => (
                  <tr key={r.month}>
                    <td className="px-3 py-2 text-left">{r.month}</td>
                    <td className="px-3 py-2">{r.payment.toFixed(2)}</td>
                    <td className="px-3 py-2 text-emerald-600 dark:text-emerald-400">{r.principal.toFixed(2)}</td>
                    <td className="px-3 py-2 text-amber-600 dark:text-amber-400">{r.interest.toFixed(2)}</td>
                    <td className="px-3 py-2">{r.balance.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. Profit & Loss Calculator */}
      {tool.id === 'calc-profit-loss' && (() => {
        const totalCost = costPrice * plQty + plOverhead;
        const revenue = sellPrice * plQty;
        const profit = revenue - totalCost;
        const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
        const roi = totalCost > 0 ? (profit / totalCost) * 100 : 0;

        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              <div>
                <label className={labelCls}>Unit Cost Price</label>
                <input type="number" value={costPrice} onChange={(e) => setCostPrice(Number(e.target.value))} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Unit Selling Price</label>
                <input type="number" value={sellPrice} onChange={(e) => setSellPrice(Number(e.target.value))} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Quantity (Units)</label>
                <input type="number" min={1} value={plQty} onChange={(e) => setPlQty(Number(e.target.value))} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Overhead / Shipping Cost</label>
                <input type="number" value={plOverhead} onChange={(e) => setPlOverhead(Number(e.target.value))} className={inputCls} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Total Revenue</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{revenue.toLocaleString()}</p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Net {profit >= 0 ? 'Profit' : 'Loss'}</p>
                <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {profit.toLocaleString()}
                </p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Profit Margin</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{margin.toFixed(2)}%</p>
              </div>
              <div className={statCardCls}>
                <p className="text-xs text-slate-500">Return on Cost (ROI / Markup)</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{roi.toFixed(2)}%</p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 8. Currency Converter */}
      {tool.id === 'calc-currency' && (() => {
        const usdVal = curAmount / (rates[curFrom] || 1);
        const converted = usdVal * (rates[curTo] || 1);
        const unitRate = (rates[curTo] || 1) / (rates[curFrom] || 1);

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">{ratesSource}</p>
              <button
                type="button"
                disabled={loadingRates}
                onClick={fetchRates}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingRates ? 'animate-spin' : ''}`} />
                Refresh Rates
              </button>
            </div>

            <div className="grid items-end gap-4 sm:grid-cols-7">
              <div className="sm:col-span-2">
                <label className={labelCls}>Amount</label>
                <input
                  type="number"
                  value={curAmount}
                  onChange={(e) => setCurAmount(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>From</label>
                <select value={curFrom} onChange={(e) => setCurFrom(e.target.value)} className={inputCls}>
                  {Object.keys(rates).map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setCurFrom(curTo);
                    setCurTo(curFrom);
                  }}
                  aria-label="Swap currencies"
                  className="rounded-lg border border-slate-300 p-2.5 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>To</label>
                <select value={curTo} onChange={(e) => setCurTo(e.target.value)} className={inputCls}>
                  {Object.keys(rates).map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-blue-600 bg-blue-50/70 p-5 dark:border-blue-500 dark:bg-blue-950/30">
              <p className="text-xs font-medium text-slate-500">
                1 {curFrom} = {unitRate.toFixed(4)} {curTo}
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {curAmount.toLocaleString()} {curFrom} = {converted.toLocaleString(undefined, { maximumFractionDigits: 2 })} {curTo}
              </p>
            </div>
          </div>
        );
      })()}

      {/* 9. Tax Calculator */}
      {tool.id === 'calc-tax' && (() => {
        const rate = salesTaxPct / 100;
        const basePrice = taxDirection === 'add' ? taxPrice : taxPrice / (1 + rate);
        const taxAmt = taxDirection === 'add' ? taxPrice * rate : taxPrice - basePrice;
        const totalWithTax = taxDirection === 'add' ? taxPrice + taxAmt : taxPrice;

        // Progressive annual income tax example
        const brackets = [
          { upTo: 600000, rate: 0 },
          { upTo: 1200000, rate: 0.05 },
          { upTo: 2200000, rate: 0.15 },
          { upTo: 3200000, rate: 0.25 },
          { upTo: Infinity, rate: 0.35 },
        ];
        let prevLimit = 0;
        let estIncomeTax = 0;
        for (const b of brackets) {
          if (annualIncomeTaxInput > prevLimit) {
            const taxableSlice = Math.min(annualIncomeTaxInput, b.upTo) - prevLimit;
            estIncomeTax += taxableSlice * b.rate;
            prevLimit = b.upTo;
          }
        }

        return (
          <div className="space-y-6">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTaxMode('sales')}
                className={`rounded-lg border px-4 py-2 text-xs font-semibold ${
                  taxMode === 'sales' ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                Sales Tax / GST / VAT
              </button>
              <button
                type="button"
                onClick={() => setTaxMode('income')}
                className={`rounded-lg border px-4 py-2 text-xs font-semibold ${
                  taxMode === 'income' ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                Progressive Income Tax Estimator
              </button>
            </div>

            {taxMode === 'sales' ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className={labelCls}>Amount</label>
                    <input type="number" value={taxPrice} onChange={(e) => setTaxPrice(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Tax Rate (%)</label>
                    <input type="number" value={salesTaxPct} onChange={(e) => setSalesTaxPct(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Mode</label>
                    <select
                      value={taxDirection}
                      onChange={(e) => setTaxDirection(e.target.value as 'add' | 'extract')}
                      className={inputCls}
                    >
                      <option value="add">Exclusive (Add Tax)</option>
                      <option value="extract">Inclusive (Extract Tax)</option>
                    </select>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className={statCardCls}>
                    <p className="text-xs text-slate-500">Net Price (Before Tax)</p>
                    <p className="mt-1 font-mono text-2xl font-bold">{basePrice.toFixed(2)}</p>
                  </div>
                  <div className={statCardCls}>
                    <p className="text-xs text-slate-500">Tax Amount ({salesTaxPct}%)</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-amber-600">{taxAmt.toFixed(2)}</p>
                  </div>
                  <div className={statCardCls}>
                    <p className="text-xs text-slate-500">Gross Total (With Tax)</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-blue-600">{totalWithTax.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="max-w-sm">
                  <label className={labelCls}>Annual Taxable Income</label>
                  <input
                    type="number"
                    value={annualIncomeTaxInput}
                    onChange={(e) => setAnnualIncomeTaxInput(Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className={statCardCls}>
                    <p className="text-xs text-slate-500">Annual Estimated Tax</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-amber-600">{estIncomeTax.toLocaleString()}</p>
                  </div>
                  <div className={statCardCls}>
                    <p className="text-xs text-slate-500">Monthly Tax Deduction</p>
                    <p className="mt-1 font-mono text-2xl font-bold">{(estIncomeTax / 12).toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                  </div>
                  <div className={statCardCls}>
                    <p className="text-xs text-slate-500">Effective Tax Rate</p>
                    <p className="mt-1 font-mono text-2xl font-bold">
                      {annualIncomeTaxInput > 0 ? ((estIncomeTax / annualIncomeTaxInput) * 100).toFixed(2) : '0'}%
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* 10. Unit Converter */}
      {tool.id === 'calc-unit' && (() => {
        const unitOptions =
          unitCategory === 'Temperature' ? ['Celsius', 'Fahrenheit', 'Kelvin'] : Object.keys(UNIT_GROUPS[unitCategory]);

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1.5">
              {(['Length', 'Weight', 'Temperature', 'Area', 'Volume', 'Speed', 'Time'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setUnitCategory(cat)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    unitCategory === cat ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid items-end gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Value</label>
                <input
                  type="number"
                  value={unitValue}
                  onChange={(e) => setUnitValue(Number(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>From Unit</label>
                <select value={unitFrom} onChange={(e) => setUnitFrom(e.target.value)} className={inputCls}>
                  {unitOptions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>To Unit</label>
                <select value={unitTo} onChange={(e) => setUnitTo(e.target.value)} className={inputCls}>
                  {unitOptions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-blue-600 bg-blue-50/70 p-5 dark:border-blue-500 dark:bg-blue-950/30">
              <p className="text-xs text-slate-500">Converted Result</p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {Number.isInteger(convertUnit) ? convertUnit : convertUnit.toFixed(6).replace(/\.?0+$/, '')} {unitTo}
              </p>
            </div>
          </div>
        );
      })()}
    </ToolShell>
  );
}
