import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { CustomExpense, TripPlan } from '../types';
import { calculateTripBudget, formatInr } from '../utils/format';

interface BudgetCalculatorViewProps {
  trips: TripPlan[];
  selectedTripId: string | null;
  onSelectTripId: (id: string) => void;
  onUpdateTripExpenses: (tripId: string, expenses: CustomExpense[]) => void;
}

const SLICE_COLORS = [
  '#0B1526',
  '#1D4ED8',
  '#3B82F6',
  '#60A5FA',
  '#0F766E',
  '#94A3B8',
];

type StayTier = 'budget' | 'comfort' | 'boutique';

export function BudgetCalculatorView({
  trips,
  selectedTripId,
  onSelectTripId,
  onUpdateTripExpenses,
}: BudgetCalculatorViewProps) {
  const activeTrip =
    trips.find((t) => t.id === selectedTripId) ?? trips[0] ?? null;

  const [distanceKm, setDistanceKm] = useState(
    activeTrip?.routeSummary
      ? Math.round(activeTrip.routeSummary.distanceMeters / 1000)
      : activeTrip?.estimatedDistanceKm || 450
  );
  const [roundTrip, setRoundTrip] = useState(true);
  const [mileageKmPerL, setMileageKmPerL] = useState(16);
  const [fuelPriceInr, setFuelPriceInr] = useState(102);
  const [days, setDays] = useState(activeTrip?.days || 4);
  const [travelers, setTravelers] = useState(activeTrip?.travelers || 2);
  const [targetBudget, setTargetBudget] = useState(activeTrip?.budgetInr || 45000);
  const [stayTier, setStayTier] = useState<StayTier>('comfort');
  const [dailyFoodPerPerson, setDailyFoodPerPerson] = useState(900);
  const [tollRatePerKm, setTollRatePerKm] = useState(1.8);
  const [dailyActivityPerPerson, setDailyActivityPerPerson] = useState(700);
  const [contingencyPercent, setContingencyPercent] = useState(8);

  const [localExpenses, setLocalExpenses] = useState<CustomExpense[]>(
    activeTrip?.customExpenses || []
  );
  const [expenseLabel, setExpenseLabel] = useState('');
  const [expenseCategory, setExpenseCategory] =
    useState<CustomExpense['category']>('Activities');
  const [expenseAmount, setExpenseAmount] = useState('');

  useEffect(() => {
    if (!activeTrip) return;
    setDistanceKm(
      activeTrip.routeSummary
        ? Math.round(activeTrip.routeSummary.distanceMeters / 1000)
        : activeTrip.estimatedDistanceKm
    );
    setDays(activeTrip.days);
    setTravelers(activeTrip.travelers);
    setTargetBudget(activeTrip.budgetInr);
    setLocalExpenses(activeTrip.customExpenses);
  }, [activeTrip?.id]);

  const expenses = activeTrip ? activeTrip.customExpenses : localExpenses;

  const breakdown = useMemo(
    () =>
      calculateTripBudget({
        distanceKm: Math.max(0, distanceKm),
        roundTrip,
        mileageKmPerL: Math.max(1, mileageKmPerL),
        fuelPriceInr: Math.max(1, fuelPriceInr),
        days: Math.max(1, days),
        travelers: Math.max(1, travelers),
        stayTier,
        dailyFoodPerPerson: Math.max(0, dailyFoodPerPerson),
        tollRatePerKm: Math.max(0, tollRatePerKm),
        dailyActivityPerPerson: Math.max(0, dailyActivityPerPerson),
        contingencyPercent: Math.max(0, contingencyPercent),
        customExpenses: expenses,
      }),
    [
      distanceKm,
      roundTrip,
      mileageKmPerL,
      fuelPriceInr,
      days,
      travelers,
      stayTier,
      dailyFoodPerPerson,
      tollRatePerKm,
      dailyActivityPerPerson,
      contingencyPercent,
      expenses,
    ]
  );

  const difference = targetBudget - breakdown.grandTotal;
  const budgetRatio = targetBudget > 0 ? breakdown.grandTotal / targetBudget : 1;

  const statusInfo =
    budgetRatio <= 0.9
      ? { label: 'Under budget', textClass: 'text-emerald-700', barClass: 'bg-emerald-600' }
      : budgetRatio <= 1
        ? { label: 'Near limit', textClass: 'text-amber-700', barClass: 'bg-amber-500' }
        : { label: 'Over budget', textClass: 'text-red-700', barClass: 'bg-red-600' };

  const pieData = [
    { name: 'Accommodation', value: breakdown.accommodation },
    { name: 'Fuel', value: breakdown.fuel },
    { name: 'Food & Dining', value: breakdown.food },
    { name: 'Activities', value: breakdown.activities + breakdown.customTotal },
    { name: 'Tolls & Permits', value: breakdown.tolls },
    { name: 'Contingency Buffer', value: breakdown.buffer },
  ].filter((d) => d.value > 0);

  const handleAddExpense = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(expenseAmount);
    if (!expenseLabel.trim() || !numericAmount || numericAmount <= 0) return;

    const newItem: CustomExpense = {
      id: `exp-${Date.now()}`,
      label: expenseLabel.trim(),
      category: expenseCategory,
      amountInr: Math.round(numericAmount),
    };

    const next = [...expenses, newItem];
    if (activeTrip) {
      onUpdateTripExpenses(activeTrip.id, next);
    } else {
      setLocalExpenses(next);
    }
    setExpenseLabel('');
    setExpenseAmount('');
  };

  const handleRemoveExpense = (expenseId: string) => {
    const next = expenses.filter((item) => item.id !== expenseId);
    if (activeTrip) {
      onUpdateTripExpenses(activeTrip.id, next);
    } else {
      setLocalExpenses(next);
    }
  };

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            Budget Calculator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Estimate road trip fuel, stay, food, tolls, and custom expenses in Indian Rupees (INR). Indicative planning tool only.
          </p>
        </div>

        {trips.length > 0 && (
          <div className="w-full sm:w-72">
            <label
              htmlFor="budget-trip-select"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Load from saved trip
            </label>
            <select
              id="budget-trip-select"
              value={activeTrip?.id || ''}
              onChange={(e) => onSelectTripId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-navy-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            >
              {trips.map((trip) => (
                <option key={trip.id} value={trip.id}>
                  {trip.title} ({formatInr(trip.budgetInr)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Estimated Total</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
            {formatInr(breakdown.grandTotal)}
          </p>
          <div className={`mt-1 flex items-center gap-1.5 text-xs font-medium ${statusInfo.textClass}`}>
            {budgetRatio <= 1 ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            <span>{statusInfo.label}</span>
          </div>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Target Budget</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
            {formatInr(targetBudget)}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {difference >= 0
              ? `${formatInr(difference)} remaining`
              : `${formatInr(Math.abs(difference))} over target`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Cost Per Traveler</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
            {formatInr(breakdown.grandTotal / Math.max(1, travelers))}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Split across {travelers} traveler{travelers > 1 ? 's' : ''}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Cost Per Day</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
            {formatInr(breakdown.grandTotal / Math.max(1, days))}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {days} day{days > 1 ? 's' : ''} · {Math.max(0, days - 1)} night
            {days - 1 === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Main Split: Inputs + Charts & Breakdown */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Controls Column */}
        <section className="xl:col-span-5 space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-navy-900">
              Trip Parameters
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={roundTrip}
                onChange={(e) => setRoundTrip(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-blue-700"
              />
              <span>Round trip</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="calc-distance" className="mb-1 block text-xs font-medium text-slate-700">
                One-way distance (km)
              </label>
              <input
                id="calc-distance"
                type="number"
                min={0}
                value={distanceKm}
                onChange={(e) => setDistanceKm(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-target" className="mb-1 block text-xs font-medium text-slate-700">
                Target budget (INR)
              </label>
              <input
                id="calc-target"
                type="number"
                min={1000}
                step={1000}
                value={targetBudget}
                onChange={(e) => setTargetBudget(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-days" className="mb-1 block text-xs font-medium text-slate-700">
                Travel days
              </label>
              <input
                id="calc-days"
                type="number"
                min={1}
                max={30}
                value={days}
                onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-travelers" className="mb-1 block text-xs font-medium text-slate-700">
                Travelers
              </label>
              <input
                id="calc-travelers"
                type="number"
                min={1}
                max={20}
                value={travelers}
                onChange={(e) => setTravelers(Math.max(1, Number(e.target.value) || 1))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-mileage" className="mb-1 block text-xs font-medium text-slate-700">
                Fuel efficiency (km/L)
              </label>
              <input
                id="calc-mileage"
                type="number"
                min={3}
                max={80}
                step={0.5}
                value={mileageKmPerL}
                onChange={(e) => setMileageKmPerL(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-fuel-price" className="mb-1 block text-xs font-medium text-slate-700">
                Fuel price (₹/L)
              </label>
              <input
                id="calc-fuel-price"
                type="number"
                min={50}
                max={200}
                value={fuelPriceInr}
                onChange={(e) => setFuelPriceInr(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-slate-700">
              Accommodation tier (per room / night)
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'budget', label: 'Budget', rate: '₹2,200' },
                  { id: 'comfort', label: 'Comfort', rate: '₹4,200' },
                  { id: 'boutique', label: 'Boutique', rate: '₹7,800' },
                ] as const
              ).map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setStayTier(tier.id)}
                  className={`rounded-md px-2 py-2 text-center transition-colors ${
                    stayTier === tier.id
                      ? 'bg-white text-navy-900 shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <span className="block text-xs font-semibold">{tier.label}</span>
                  <span className="block font-mono text-[11px] text-slate-500 tabular-nums">
                    {tier.rate}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="calc-food" className="mb-1 block text-xs font-medium text-slate-700">
                Food / person / day
              </label>
              <input
                id="calc-food"
                type="number"
                min={0}
                step={50}
                value={dailyFoodPerPerson}
                onChange={(e) => setDailyFoodPerPerson(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-activity" className="mb-1 block text-xs font-medium text-slate-700">
                Activities / day
              </label>
              <input
                id="calc-activity"
                type="number"
                min={0}
                step={100}
                value={dailyActivityPerPerson}
                onChange={(e) => setDailyActivityPerPerson(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-toll" className="mb-1 block text-xs font-medium text-slate-700">
                Toll rate (₹/km)
              </label>
              <input
                id="calc-toll"
                type="number"
                min={0}
                step={0.2}
                value={tollRatePerKm}
                onChange={(e) => setTollRatePerKm(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="calc-buffer" className="font-medium text-slate-700">
                Contingency buffer
              </label>
              <span className="font-mono font-semibold text-navy-900 tabular-nums">
                {contingencyPercent}%
              </span>
            </div>
            <input
              id="calc-buffer"
              type="range"
              min={0}
              max={25}
              value={contingencyPercent}
              onChange={(e) => setContingencyPercent(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-blue-700"
            />
          </div>
        </section>

        {/* Visualization & Custom Expenses Column */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-navy-900">
                Cost Allocation Breakdown
              </h2>
              <span className="text-xs text-slate-500">
                {roundTrip ? `${distanceKm * 2} km round trip` : `${distanceKm} km one way`}
              </span>
            </div>

            {/* Utilization bar */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-slate-600">Budget utilization</span>
                <span className="font-mono font-semibold text-navy-900 tabular-nums">
                  {Math.round(budgetRatio * 100)}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${statusInfo.barClass}`}
                  style={{ width: `${Math.min(100, Math.round(budgetRatio * 100))}%` }}
                />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-12 items-center">
              <div className="md:col-span-6 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {pieData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={SLICE_COLORS[idx % SLICE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => [formatInr(Number(val)), 'Estimated']}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="md:col-span-6 divide-y divide-slate-100">
                {pieData.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{
                          backgroundColor: SLICE_COLORS[idx % SLICE_COLORS.length],
                        }}
                      />
                      <span className="text-slate-700">{item.name}</span>
                    </div>
                    <span className="font-mono font-semibold text-navy-900 tabular-nums">
                      {formatInr(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Custom Expense Line Items */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <h2 className="text-base font-semibold text-navy-900">
                Additional Trip Expenses
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Add permits, vehicle rentals, parking, or safari fees. Changes save to the selected trip.
              </p>
            </div>

            <form
              onSubmit={handleAddExpense}
              className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12"
            >
              <input
                type="text"
                value={expenseLabel}
                onChange={(e) => setExpenseLabel(e.target.value)}
                placeholder="Expense label (e.g., Rohtang permit)"
                className="h-10 rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none sm:col-span-5"
              />
              <select
                value={expenseCategory}
                onChange={(e) =>
                  setExpenseCategory(e.target.value as CustomExpense['category'])
                }
                aria-label="Expense category"
                className="h-10 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none sm:col-span-3"
              >
                <option value="Activities">Activities</option>
                <option value="Tolls & Permits">Tolls &amp; Permits</option>
                <option value="Fuel">Fuel</option>
                <option value="Stay">Stay</option>
                <option value="Food">Food</option>
                <option value="Other">Other</option>
              </select>
              <input
                type="number"
                min={1}
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                placeholder="₹ Amount"
                className="h-10 rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none sm:col-span-2"
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-1 rounded-lg bg-navy-900 px-3 text-xs font-semibold text-white hover:bg-navy-800 whitespace-nowrap sm:col-span-2"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </form>

            {expenses.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No custom expenses added yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {expenses.map((exp) => (
                  <li
                    key={exp.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-navy-900">
                        {exp.label}
                      </p>
                      <p className="text-xs text-slate-500">{exp.category}</p>
                    </div>
                    <span className="font-mono font-semibold text-navy-900 tabular-nums">
                      {formatInr(exp.amountInr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExpense(exp.id)}
                      aria-label={`Remove ${exp.label}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
