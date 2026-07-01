import { useState, useEffect, useMemo, useCallback } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";

// ── Financial Year Config ──
// FY runs Jul→Jun. FY 2026-27 = Jul 2026 to Jun 2027
const FY_START = 6; // July (0-indexed)
const FY_MONTHS = Array.from({ length: 12 }, (_, i) => {
  const m = (FY_START + i) % 12;
  return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m];
});
// FY_MONTHS = ["Jul","Aug","Sep","Oct","Nov","Dec","Jan","Feb","Mar","Apr","May","Jun"]

const fyMonthToCalendar = (fyIndex, fyStartYear) => ({
  month: (FY_START + fyIndex) % 12,
  year: fyStartYear + Math.floor((FY_START + fyIndex) / 12),
});

const calendarToFyIndex = (calMonth, calYear, fyStartYear) => {
  const totalMonths = (calYear - fyStartYear) * 12 + (calMonth - FY_START);
  return totalMonths >= 0 && totalMonths < 12 ? totalMonths : -1;
};

const getCurrentFY = () => {
  const now = new Date();
  const m = now.getMonth(), y = now.getFullYear();
  return m >= FY_START ? y : y - 1;
};

// ── Budget Items ──
const RAW = [
  ["Cook & Maid","🏠 Housing",14000,"E"],
  ["Rent","🏠 Housing",43000,"E"],
  ["HDFC 2.3lkhs FEB'28","💳 Loan EMIs",7574,"E"],
  ["HDFC 23K EMI Jul'26","💳 Loan EMIs",2119,"E"],
  ["HDFC EMI Jan'29 12lkhs","💳 Loan EMIs",40000,"E"],
  ["HDFC EMI Mar'27 14.9L, Sep'29 7.51L","💳 Loan EMIs",54000,"E"],
  ["ICICI EMI Oct'26","💳 Loan EMIs",3069,"E"],
  ["Kotak EMI 3lkhs Jan'29","💳 Loan EMIs",10000,"E"],
  ["Sony XM5 EMI Aug'26","💳 Loan EMIs",1183,"E"],
  ["Tata Cap EMI Nov'27","💳 Loan EMIs",20100,"E"],
  ["HDFC CC - 80k/2.61lks","💳 Credit Cards",4000,"E"],
  ["HSBC CC 80k/1.87lks","💳 Credit Cards",4000,"E"],
  ["ICICI 2 CC - 1.22lk/2.3lks","💳 Credit Cards",6000,"E"],
  ["ICICI CC 0/50k","💳 Credit Cards",0,"E"],
  ["Kotak CC - 0/1.88lkhs","💳 Credit Cards",0,"E"],
  ["RBL CC - 0/3.16lkhs","💳 Credit Cards",0,"E"],
  ["SBI CC 0/2.16lkhs","💳 Credit Cards",0,"E"],
  ["Electricity","⚡ Utilities",2400,"E"],
  ["Gas","⚡ Utilities",1000,"E"],
  ["Internet","⚡ Utilities",1750,"E"],
  ["Water","⚡ Utilities",550,"E"],
  ["LTI Premium","🏥 Health",944,"E"],
  ["Medicine","🏥 Health",5500,"E"],
  ["Misc. Medicine","🏥 Health",2000,"E"],
  ["Fuel","🚗 Transport",3000,"E"],
  ["Hosp Cab","🚗 Transport",1000,"E"],
  ["Chicken","🛒 Groceries & Food",4000,"E"],
  ["Curd","🛒 Groceries & Food",2100,"E"],
  ["Dhara Oil","🛒 Groceries & Food",1000,"E"],
  ["Dry Fruits","🛒 Groceries & Food",1500,"N"],
  ["Fish/Mutton","🛒 Groceries & Food",3000,"E"],
  ["Fruits","🛒 Groceries & Food",4000,"E"],
  ["Ghee","🛒 Groceries & Food",1000,"E"],
  ["Milk","🛒 Groceries & Food",2000,"E"],
  ["Monthly Grocery","🛒 Groceries & Food",6000,"E"],
  ["Peanut Butter","🛒 Groceries & Food",400,"N"],
  ["Snacks","🛒 Groceries & Food",2000,"E"],
  ["Tender Coconut","🛒 Groceries & Food",2100,"E"],
  ["Tissues","🛒 Groceries & Food",500,"N"],
  ["Vegetables","🛒 Groceries & Food",8000,"E"],
  ["Dad","🏡 Home & Personal",15000,"E"],
  ["Miscellaneous","🏡 Home & Personal",5000,"N"],
  ["Outings","🏡 Home & Personal",5000,"N"],
  ["Pocket Money","💰 Savings & Others",10000,"N"],
];

const ITEMS = RAW.map(([name, category, monthlyBudget, p], i) => ({
  id: i, name, category, monthlyBudget, priority: p === "E" ? "Essential" : "Nice-to-have"
}));

const CATEGORIES = [
  "🏠 Housing","💳 Loan EMIs","💳 Credit Cards","⚡ Utilities",
  "🏥 Health","🚗 Transport","🛒 Groceries & Food","🏡 Home & Personal","💰 Savings & Others"
];

const CAT_COLORS = {
  "🏠 Housing": "#3b82f6", "💳 Loan EMIs": "#8b5cf6", "💳 Credit Cards": "#ef4444",
  "⚡ Utilities": "#f59e0b", "🏥 Health": "#10b981", "🚗 Transport": "#f97316",
  "🛒 Groceries & Food": "#14b8a6", "🏡 Home & Personal": "#ec4899", "💰 Savings & Others": "#6366f1",
};

// ── Seed Data (Jul 2026 onward) ──
const SEED = [];

const fmt = (n) => "₹" + Math.abs(n).toLocaleString("en-IN");
const fmtSign = (n) => (n < 0 ? "−" : "+") + fmt(n);

export default function ExpenseTracker() {
  const [tab, setTab] = useState("dashboard");
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFY, setActiveFY] = useState(getCurrentFY());
  const [selFyMonth, setSelFyMonth] = useState(0); // FY month index (0 = Jul)
  const [formDate, setFormDate] = useState(new Date().toISOString().split("T")[0]);
  const [formItem, setFormItem] = useState("");
  const [formAmt, setFormAmt] = useState("");
  const [toast, setToast] = useState("");
  const [txnFilter, setTxnFilter] = useState("all");
  const [confirmDel, setConfirmDel] = useState(null);

  // Set selFyMonth to current month within FY on load
  useEffect(() => {
    const now = new Date();
    const fi = calendarToFyIndex(now.getMonth(), now.getFullYear(), getCurrentFY());
    if (fi >= 0) setSelFyMonth(fi);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get("et:transactions:v4");
        setTxns(JSON.parse(r.value));
      } catch {
        setTxns(SEED);
        try { await window.storage.set("et:transactions:v4", JSON.stringify(SEED)); } catch {}
      }
      setLoading(false);
    })();
  }, []);

  const save = useCallback(async (newTxns) => {
    setTxns(newTxns);
    try { await window.storage.set("et:transactions:v4", JSON.stringify(newTxns)); } catch {}
  }, []);

  // Available FYs (from transactions + current)
  const availableFYs = useMemo(() => {
    const fys = new Set([getCurrentFY()]);
    txns.forEach(t => {
      const d = new Date(t.date);
      const fy = d.getMonth() >= FY_START ? d.getFullYear() : d.getFullYear() - 1;
      fys.add(fy);
    });
    return [...fys].sort();
  }, [txns]);

  // Actuals indexed by FY month index (0-11) for the active FY
  const fyActuals = useMemo(() => {
    const result = Array.from({ length: 12 }, () => ({}));
    txns.forEach(t => {
      const d = new Date(t.date);
      const fi = calendarToFyIndex(d.getMonth(), d.getFullYear(), activeFY);
      if (fi < 0) return;
      result[fi][t.itemId] = (result[fi][t.itemId] || 0) + t.amount;
    });
    return result;
  }, [txns, activeFY]);

  const catFyActual = useCallback((cat, fi) => {
    return ITEMS.filter(it => it.category === cat)
      .reduce((s, it) => s + (fyActuals[fi]?.[it.id] || 0), 0);
  }, [fyActuals]);

  const catBudget = useMemo(() => {
    const r = {};
    CATEGORIES.forEach(c => {
      r[c] = ITEMS.filter(it => it.category === c).reduce((s, it) => s + it.monthlyBudget, 0);
    });
    return r;
  }, []);

  const totalMonthlyBudget = ITEMS.reduce((s, it) => s + it.monthlyBudget, 0);
  const totalAnnualBudget = totalMonthlyBudget * 12;

  const selMonthSpent = useMemo(() =>
    CATEGORIES.reduce((s, c) => s + catFyActual(c, selFyMonth), 0), [catFyActual, selFyMonth]);

  const ytdActual = useMemo(() =>
    CATEGORIES.reduce((s, c) =>
      s + Array.from({ length: 12 }, (_, fi) => catFyActual(c, fi)).reduce((a, b) => a + b, 0), 0),
    [catFyActual]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2500); };

  const addExpense = async () => {
    if (!formDate || formItem === "" || !formAmt || Number(formAmt) <= 0) {
      showToast("⚠ Please fill all fields with valid values"); return;
    }
    const newTxn = {
      id: `txn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: formDate, itemId: Number(formItem), amount: Number(formAmt)
    };
    await save([...txns, newTxn]);
    setFormItem(""); setFormAmt("");
    showToast("✓ Expense added successfully!");
  };

  const deleteExpense = async (id) => {
    await save(txns.filter(t => t.id !== id));
    setConfirmDel(null);
    showToast("Expense deleted");
  };

  const resetData = async () => {
    await save(SEED);
    showToast("All expenses cleared");
  };

  // Selected calendar month/year for display
  const selCal = fyMonthToCalendar(selFyMonth, activeFY);
  const selMonthLabel = `${FY_MONTHS[selFyMonth]} ${selCal.year}`;
  const fyLabel = `FY ${activeFY}–${(activeFY + 1).toString().slice(-2)}`;

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-slate-950">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-300 text-sm">Loading your finances...</p>
      </div>
    </div>
  );

  const allItemsGrouped = CATEGORIES.map(cat => ({
    cat, items: ITEMS.filter(it => it.category === cat)
  }));

  const filteredTxns = [...txns]
    .filter(t => {
      const d = new Date(t.date);
      const fy = d.getMonth() >= FY_START ? d.getFullYear() : d.getFullYear() - 1;
      if (fy !== activeFY) return false;
      if (txnFilter === "all") return true;
      const fi = calendarToFyIndex(d.getMonth(), d.getFullYear(), activeFY);
      return fi === Number(txnFilter);
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  const chartData = FY_MONTHS.map((m, fi) => {
    const cal = fyMonthToCalendar(fi, activeFY);
    return {
      name: `${m}'${cal.year.toString().slice(-2)}`,
      budget: totalMonthlyBudget,
      actual: CATEGORIES.reduce((s, c) => s + catFyActual(c, fi), 0),
    };
  });

  const pieData = CATEGORIES.map(c => ({
    name: c.replace(/^[^\s]+\s/, ""),
    value: catFyActual(c, selFyMonth),
    color: CAT_COLORS[c], fullName: c,
  })).filter(d => d.value > 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100" style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}>
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white px-5 py-2.5 rounded-lg shadow-xl text-sm font-medium animate-bounce">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-slate-900 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <div>
                <h1 className="text-lg font-bold tracking-tight">
                  <span className="text-indigo-400">₹</span> Home Expense Tracker
                </h1>
                <p className="text-slate-500 text-xs mt-0.5">Marshal & Wife · Bangalore</p>
              </div>
              <select value={activeFY} onChange={e => { setActiveFY(Number(e.target.value)); setSelFyMonth(0); }}
                className="bg-indigo-800/40 border border-indigo-600/30 rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-300 outline-none focus:ring-2 focus:ring-indigo-500">
                {availableFYs.map(fy => (
                  <option key={fy} value={fy}>FY {fy}–{(fy+1).toString().slice(-2)}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-1 bg-slate-800/60 p-1 rounded-lg">
              {[["dashboard","📊 Dashboard"],["budget","💰 Budget"],["expenses","➕ Expenses"]].map(([key, label]) => (
                <button key={key} onClick={() => setTab(key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                    tab === key ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/50" : "text-slate-400 hover:text-white hover:bg-slate-700/50"
                  }`}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-5">

        {/* ====== DASHBOARD ====== */}
        {tab === "dashboard" && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Month</label>
              <select value={selFyMonth} onChange={e => setSelFyMonth(Number(e.target.value))}
                className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none">
                {FY_MONTHS.map((m, fi) => {
                  const cal = fyMonthToCalendar(fi, activeFY);
                  return <option key={fi} value={fi}>{m} {cal.year}</option>;
                })}
              </select>
              <span className="text-xs text-slate-600 ml-1">{fyLabel}</span>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                ["Monthly Budget", fmt(totalMonthlyBudget), "bg-indigo-500/10 border-indigo-500/20", "text-indigo-400"],
                [`Spent (${FY_MONTHS[selFyMonth]})`, fmt(selMonthSpent), "bg-orange-500/10 border-orange-500/20", "text-orange-400"],
                ["Annual Budget", fmt(totalAnnualBudget), "bg-cyan-500/10 border-cyan-500/20", "text-cyan-400"],
                [`${fyLabel} Actual`, fmt(ytdActual), "bg-purple-500/10 border-purple-500/20", "text-purple-400"],
                ["vs Annual Budget", fmtSign(ytdActual - totalAnnualBudget),
                  ytdActual - totalAnnualBudget <= 0 ? "bg-emerald-500/10 border-emerald-500/20" : "bg-red-500/10 border-red-500/20",
                  ytdActual - totalAnnualBudget <= 0 ? "text-emerald-400" : "text-red-400"],
              ].map(([label, val, bg, color], i) => (
                <div key={i} className={`rounded-xl border p-3.5 ${bg}`}>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">{label}</p>
                  <p className={`text-base sm:text-lg font-bold ${color}`}>{val}</p>
                </div>
              ))}
            </div>

            {/* Category Breakdown + Pie */}
            <div className="grid lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800">
                  <h2 className="text-sm font-semibold text-slate-300">By Category — {selMonthLabel}</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-500 uppercase tracking-wider border-b border-slate-800/50">
                        <th className="text-left px-4 py-2.5 font-semibold">Category</th>
                        <th className="text-right px-3 py-2.5 font-semibold">Budget</th>
                        <th className="text-right px-3 py-2.5 font-semibold">Actual</th>
                        <th className="text-right px-3 py-2.5 font-semibold">Diff</th>
                        <th className="text-right px-4 py-2.5 font-semibold">% Used</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CATEGORIES.map(cat => {
                        const bgt = catBudget[cat], act = catFyActual(cat, selFyMonth);
                        const diff = act - bgt, pct = bgt > 0 ? (act / bgt * 100) : 0;
                        return (
                          <tr key={cat} className="border-b border-slate-800/30 hover:bg-slate-800/30">
                            <td className="px-4 py-2.5 font-medium">
                              <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ backgroundColor: CAT_COLORS[cat] }} />
                              {cat}
                            </td>
                            <td className="text-right px-3 py-2.5 text-slate-400">{fmt(bgt)}</td>
                            <td className="text-right px-3 py-2.5 font-semibold text-slate-200">{fmt(act)}</td>
                            <td className={`text-right px-3 py-2.5 font-semibold ${diff <= 0 ? "text-emerald-400" : "text-red-400"}`}>
                              {diff === 0 ? "—" : fmtSign(diff)}
                            </td>
                            <td className="text-right px-4 py-2.5">
                              <div className="flex items-center justify-end gap-2">
                                <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                  <div className="h-full rounded-full transition-all" style={{
                                    width: `${Math.min(pct, 100)}%`,
                                    backgroundColor: pct > 100 ? "#ef4444" : CAT_COLORS[cat]
                                  }} />
                                </div>
                                <span className="text-slate-500 w-10 text-right">{pct.toFixed(0)}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-slate-800/40 font-bold">
                        <td className="px-4 py-2.5">TOTAL</td>
                        <td className="text-right px-3 py-2.5 text-slate-300">{fmt(totalMonthlyBudget)}</td>
                        <td className="text-right px-3 py-2.5 text-white">{fmt(selMonthSpent)}</td>
                        <td className={`text-right px-3 py-2.5 ${selMonthSpent - totalMonthlyBudget <= 0 ? "text-emerald-400" : "text-red-400"}`}>
                          {fmtSign(selMonthSpent - totalMonthlyBudget)}
                        </td>
                        <td className="text-right px-4 py-2.5 text-slate-400">
                          {totalMonthlyBudget > 0 ? (selMonthSpent / totalMonthlyBudget * 100).toFixed(0) : 0}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-slate-900/50 rounded-xl border border-slate-800 p-4">
                <h2 className="text-sm font-semibold text-slate-300 mb-3">Spending Split — {FY_MONTHS[selFyMonth]}</h2>
                {pieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                        paddingAngle={3} stroke="none">
                        {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                      <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }}
                        itemStyle={{ color: "#e2e8f0" }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <div className="flex items-center justify-center h-48 text-slate-600 text-sm">No spending data</div>}
                <div className="space-y-1.5 mt-2">
                  {pieData.map(d => (
                    <div key={d.fullName} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                        <span className="text-slate-400">{d.name}</span>
                      </span>
                      <span className="text-slate-300 font-medium">{fmt(d.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* FY Year-to-Date Summary */}
            <div className="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800">
                <h2 className="text-sm font-semibold text-slate-300">{fyLabel} — Year-to-Date Summary</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-500 uppercase tracking-wider border-b border-slate-800/50">
                      <th className="text-left px-4 py-2.5 font-semibold">Category</th>
                      <th className="text-right px-3 py-2.5 font-semibold">Annual Budget</th>
                      <th className="text-right px-3 py-2.5 font-semibold">FY Actual</th>
                      <th className="text-right px-3 py-2.5 font-semibold">vs Annual</th>
                      <th className="text-right px-4 py-2.5 font-semibold">% Used</th>
                      <th className="text-center px-3 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CATEGORIES.map(cat => {
                      const annBgt = catBudget[cat] * 12;
                      const fyTotal = Array.from({ length: 12 }, (_, fi) => catFyActual(cat, fi)).reduce((a, b) => a + b, 0);
                      const vs = fyTotal - annBgt;
                      const pct = annBgt > 0 ? (fyTotal / annBgt * 100) : 0;
                      const now = new Date();
                      const currentFi = calendarToFyIndex(now.getMonth(), now.getFullYear(), activeFY);
                      const monthsElapsed = currentFi >= 0 ? currentFi + 1 : 12;
                      const expectedPct = monthsElapsed / 12 * 100;
                      const status = fyTotal === 0 ? "No data" : pct <= expectedPct * 1.1 ? "✅ On track" : "⚠️ Watch";
                      return (
                        <tr key={cat} className="border-b border-slate-800/30 hover:bg-slate-800/30">
                          <td className="px-4 py-2.5 font-medium">
                            <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ backgroundColor: CAT_COLORS[cat] }} />
                            {cat}
                          </td>
                          <td className="text-right px-3 py-2.5 text-slate-400">{fmt(annBgt)}</td>
                          <td className="text-right px-3 py-2.5 font-semibold text-slate-200">{fmt(fyTotal)}</td>
                          <td className={`text-right px-3 py-2.5 font-semibold ${vs <= 0 ? "text-emerald-400" : "text-red-400"}`}>{fmtSign(vs)}</td>
                          <td className="text-right px-4 py-2.5 text-slate-400">{pct.toFixed(1)}%</td>
                          <td className="text-center px-3 py-2.5 text-[11px]">{status}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Monthly Overview Chart */}
            <div className="bg-slate-900/50 rounded-xl border border-slate-800 p-4">
              <h2 className="text-sm font-semibold text-slate-300 mb-4">{fyLabel} Monthly Overview</h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData} barGap={2}>
                  <XAxis dataKey="name" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false}
                    tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }}
                    itemStyle={{ color: "#e2e8f0" }} labelStyle={{ color: "#94a3b8" }} />
                  <Bar dataKey="budget" fill="#334155" radius={[3, 3, 0, 0]} name="Budget" />
                  <Bar dataKey="actual" radius={[3, 3, 0, 0]} name="Actual">
                    {chartData.map((d, i) => (
                      <Cell key={i} fill={d.actual > d.budget ? "#ef4444" : d.actual > 0 ? "#6366f1" : "#1e293b"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-5 mt-2 text-[10px] text-slate-500">
                <span className="flex items-center gap-1"><span className="w-3 h-2 bg-slate-700 rounded" /> Budget</span>
                <span className="flex items-center gap-1"><span className="w-3 h-2 bg-indigo-500 rounded" /> Actual</span>
                <span className="flex items-center gap-1"><span className="w-3 h-2 bg-red-500 rounded" /> Over Budget</span>
              </div>
            </div>
          </div>
        )}

        {/* ====== BUDGET TAB ====== */}
        {tab === "budget" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-semibold text-slate-300">Budget vs Actual — {fyLabel}</h2>
              <p className="text-[10px] text-slate-600">Columns = actual spend per month · Negative = under budget (good)</p>
            </div>

            <div className="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-slate-500 uppercase tracking-wider border-b border-slate-800 text-[9px]">
                      <th className="text-left px-3 py-2.5 font-semibold sticky left-0 bg-slate-900 z-10 min-w-[140px]">Expense Item</th>
                      <th className="text-left px-2 py-2.5 font-semibold min-w-[100px]">Category</th>
                      <th className="text-right px-2 py-2.5 font-semibold">Mo. Bgt</th>
                      <th className="text-right px-2 py-2.5 font-semibold">Ann. Bgt</th>
                      {FY_MONTHS.map((m, fi) => {
                        const cal = fyMonthToCalendar(fi, activeFY);
                        return <th key={fi} className="text-right px-2 py-2.5 font-semibold min-w-[60px]">{m}'{cal.year.toString().slice(-2)}</th>;
                      })}
                      <th className="text-right px-2 py-2.5 font-semibold">Total</th>
                      <th className="text-right px-3 py-2.5 font-semibold">vs Bgt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ITEMS.map(item => {
                      const monthVals = FY_MONTHS.map((_, fi) => fyActuals[fi]?.[item.id] || 0);
                      const total = monthVals.reduce((a, b) => a + b, 0);
                      const vs = total - item.monthlyBudget * 12;
                      return (
                        <tr key={item.id} className="border-b border-slate-800/20 hover:bg-slate-800/20">
                          <td className="px-3 py-1.5 font-medium text-slate-300 sticky left-0 bg-slate-950/80 backdrop-blur z-10 truncate max-w-[160px]" title={item.name}>
                            {item.name}
                          </td>
                          <td className="px-2 py-1.5">
                            <span className="inline-block w-1.5 h-1.5 rounded-full mr-1" style={{ backgroundColor: CAT_COLORS[item.category] }} />
                            <span className="text-slate-500">{item.category.replace(/^[^\s]+\s/, "")}</span>
                          </td>
                          <td className="text-right px-2 py-1.5 text-slate-400">{fmt(item.monthlyBudget)}</td>
                          <td className="text-right px-2 py-1.5 text-slate-400">{fmt(item.monthlyBudget * 12)}</td>
                          {monthVals.map((v, fi) => (
                            <td key={fi} className={`text-right px-2 py-1.5 ${v > 0 ? "text-indigo-300 font-medium" : "text-slate-700"}`}>
                              {v > 0 ? fmt(v) : "—"}
                            </td>
                          ))}
                          <td className="text-right px-2 py-1.5 text-slate-200 font-semibold">{total > 0 ? fmt(total) : "—"}</td>
                          <td className={`text-right px-3 py-1.5 font-semibold ${vs <= 0 ? "text-emerald-400" : "text-red-400"}`}>
                            {item.monthlyBudget > 0 ? fmtSign(vs) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-800/50 font-bold border-t-2 border-slate-700">
                      <td className="px-3 py-2 sticky left-0 bg-slate-800/90 z-10">TOTAL</td>
                      <td></td>
                      <td className="text-right px-2 py-2 text-slate-300">{fmt(totalMonthlyBudget)}</td>
                      <td className="text-right px-2 py-2 text-slate-300">{fmt(totalAnnualBudget)}</td>
                      {FY_MONTHS.map((_, fi) => {
                        const mTotal = ITEMS.reduce((s, it) => s + (fyActuals[fi]?.[it.id] || 0), 0);
                        return <td key={fi} className="text-right px-2 py-2 text-indigo-300">{mTotal > 0 ? fmt(mTotal) : "—"}</td>;
                      })}
                      <td className="text-right px-2 py-2 text-white">{fmt(ytdActual)}</td>
                      <td className={`text-right px-3 py-2 ${ytdActual - totalAnnualBudget <= 0 ? "text-emerald-400" : "text-red-400"}`}>
                        {fmtSign(ytdActual - totalAnnualBudget)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Category Summary */}
            <div className="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800">
                <h2 className="text-sm font-semibold text-slate-300">Category Summary — {fyLabel}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-slate-500 uppercase tracking-wider border-b border-slate-800 text-[9px]">
                      <th className="text-left px-3 py-2.5 font-semibold sticky left-0 bg-slate-900 z-10 min-w-[130px]">Category</th>
                      <th className="text-right px-2 py-2.5 font-semibold">Mo. Bgt</th>
                      <th className="text-right px-2 py-2.5 font-semibold">Ann. Bgt</th>
                      {FY_MONTHS.map((m, fi) => {
                        const cal = fyMonthToCalendar(fi, activeFY);
                        return <th key={fi} className="text-right px-2 py-2.5 font-semibold min-w-[60px]">{m}'{cal.year.toString().slice(-2)}</th>;
                      })}
                      <th className="text-right px-2 py-2.5 font-semibold">Total</th>
                      <th className="text-right px-2 py-2.5 font-semibold">vs Ann.</th>
                      <th className="text-right px-3 py-2.5 font-semibold">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CATEGORIES.map(cat => {
                      const mb = catBudget[cat], ab = mb * 12;
                      const monthVals = FY_MONTHS.map((_, fi) => catFyActual(cat, fi));
                      const total = monthVals.reduce((a, b) => a + b, 0);
                      const vs = total - ab, pct = ab > 0 ? (total / ab * 100) : 0;
                      return (
                        <tr key={cat} className="border-b border-slate-800/20 hover:bg-slate-800/20">
                          <td className="px-3 py-2 font-medium sticky left-0 bg-slate-950/80 backdrop-blur z-10">
                            <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: CAT_COLORS[cat] }} />
                            {cat}
                          </td>
                          <td className="text-right px-2 py-2 text-slate-400">{fmt(mb)}</td>
                          <td className="text-right px-2 py-2 text-slate-400">{fmt(ab)}</td>
                          {monthVals.map((v, fi) => (
                            <td key={fi} className={`text-right px-2 py-2 ${v > 0 ? "text-indigo-300 font-medium" : "text-slate-700"}`}>
                              {v > 0 ? fmt(v) : "—"}
                            </td>
                          ))}
                          <td className="text-right px-2 py-2 text-slate-200 font-semibold">{total > 0 ? fmt(total) : "—"}</td>
                          <td className={`text-right px-2 py-2 font-semibold ${vs <= 0 ? "text-emerald-400" : "text-red-400"}`}>{fmtSign(vs)}</td>
                          <td className="text-right px-3 py-2 text-slate-400">{pct.toFixed(1)}%</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-800/50 font-bold border-t-2 border-slate-700">
                      <td className="px-3 py-2 sticky left-0 bg-slate-800/90 z-10">GRAND TOTAL</td>
                      <td className="text-right px-2 py-2 text-slate-300">{fmt(totalMonthlyBudget)}</td>
                      <td className="text-right px-2 py-2 text-slate-300">{fmt(totalAnnualBudget)}</td>
                      {FY_MONTHS.map((_, fi) => {
                        const v = CATEGORIES.reduce((s, c) => s + catFyActual(c, fi), 0);
                        return <td key={fi} className="text-right px-2 py-2 text-indigo-300">{v > 0 ? fmt(v) : "—"}</td>;
                      })}
                      <td className="text-right px-2 py-2 text-white">{fmt(ytdActual)}</td>
                      <td className={`text-right px-2 py-2 ${ytdActual - totalAnnualBudget <= 0 ? "text-emerald-400" : "text-red-400"}`}>
                        {fmtSign(ytdActual - totalAnnualBudget)}
                      </td>
                      <td className="text-right px-3 py-2 text-slate-400">
                        {(ytdActual / totalAnnualBudget * 100).toFixed(1)}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====== EXPENSES TAB ====== */}
        {tab === "expenses" && (
          <div className="space-y-5">
            <div className="bg-gradient-to-br from-indigo-900/30 to-slate-900/50 rounded-xl border border-indigo-500/20 p-5">
              <h2 className="text-sm font-semibold text-indigo-300 mb-4">Add New Expense</h2>
              <div className="grid sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Date</label>
                  <input type="date" value={formDate} onChange={e => setFormDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Expense Item</label>
                  <select value={formItem} onChange={e => setFormItem(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none">
                    <option value="">Select an expense item...</option>
                    {allItemsGrouped.map(g => (
                      <optgroup key={g.cat} label={g.cat}>
                        {g.items.map(it => (
                          <option key={it.id} value={it.id}>{it.name} (₹{it.monthlyBudget.toLocaleString("en-IN")}/mo)</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Amount (₹)</label>
                  <input type="number" value={formAmt} onChange={e => setFormAmt(e.target.value)} placeholder="0"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
              </div>
              <div className="flex gap-3 mt-4">
                <button onClick={addExpense}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-5 py-2 rounded-lg transition-all shadow-lg shadow-indigo-900/40 active:scale-95">
                  Add Expense
                </button>
                <button onClick={resetData}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-400 text-sm px-4 py-2 rounded-lg transition-all border border-slate-700">
                  Clear All Expenses
                </button>
              </div>
            </div>

            <div className="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-sm font-semibold text-slate-300">
                  Transaction History — {fyLabel}
                  <span className="text-slate-600 font-normal ml-2">({filteredTxns.length} entries)</span>
                </h2>
                <select value={txnFilter} onChange={e => setTxnFilter(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="all">All Months</option>
                  {FY_MONTHS.map((m, fi) => {
                    const cal = fyMonthToCalendar(fi, activeFY);
                    return <option key={fi} value={fi}>{m} {cal.year}</option>;
                  })}
                </select>
              </div>
              <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-900 z-10">
                    <tr className="text-slate-500 uppercase tracking-wider border-b border-slate-800">
                      <th className="text-left px-4 py-2.5 font-semibold">Date</th>
                      <th className="text-left px-3 py-2.5 font-semibold">Expense Item</th>
                      <th className="text-left px-3 py-2.5 font-semibold">Category</th>
                      <th className="text-right px-3 py-2.5 font-semibold">Amount</th>
                      <th className="text-center px-3 py-2.5 font-semibold w-16"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTxns.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-8 text-slate-600">No transactions found for this period</td></tr>
                    ) : filteredTxns.map(t => {
                      const item = ITEMS[t.itemId];
                      return (
                        <tr key={t.id} className="border-b border-slate-800/20 hover:bg-slate-800/20">
                          <td className="px-4 py-2 text-slate-400">
                            {new Date(t.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                          </td>
                          <td className="px-3 py-2 text-slate-200 font-medium">{item?.name || "Unknown"}</td>
                          <td className="px-3 py-2">
                            <span className="inline-flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: CAT_COLORS[item?.category] }} />
                              <span className="text-slate-500">{item?.category?.replace(/^[^\s]+\s/, "")}</span>
                            </span>
                          </td>
                          <td className="text-right px-3 py-2 text-indigo-300 font-semibold">{fmt(t.amount)}</td>
                          <td className="text-center px-3 py-2">
                            {confirmDel === t.id ? (
                              <div className="flex gap-1 justify-center">
                                <button onClick={() => deleteExpense(t.id)}
                                  className="text-red-400 hover:text-red-300 text-[10px] font-medium px-1.5 py-0.5 bg-red-500/10 rounded">Yes</button>
                                <button onClick={() => setConfirmDel(null)}
                                  className="text-slate-500 hover:text-slate-300 text-[10px] font-medium px-1.5 py-0.5 bg-slate-700/50 rounded">No</button>
                              </div>
                            ) : (
                              <button onClick={() => setConfirmDel(t.id)}
                                className="text-slate-600 hover:text-red-400 transition-colors text-sm" title="Delete">×</button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="max-w-7xl mx-auto px-4 py-4 mt-4 border-t border-slate-800/50">
        <p className="text-[10px] text-slate-700 text-center">
          Expense Tracker · {fyLabel} · Data persists across sessions · {txns.length} transactions stored
        </p>
      </div>
    </div>
  );
}
