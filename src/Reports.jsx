import React, { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, ArrowLeft, ChevronLeft, Edit3, HeartPulse, PieChart, Plus, Search, Wallet, Target, ReceiptText } from 'lucide-react'
import { fa, money, health, monthName, shortDate, sum, normalize, inMonth, shiftMonth, summarize } from './finance'

export function Empty({icon: Icon, children}) {
  return <div className="empty"><Icon/>{children}</div>
}

export function Summary({summary}) {
  const {income, expense, balance} = summary
  return <section className="summary panel">
    <div><span>خالص دخل‌وخرج ماه</span><strong><bdi dir="ltr">{money(balance)}</bdi> <small>تومان</small></strong></div>
    <div><span><ArrowDownLeft className="income"/>درآمد</span><b>{money(income)} <small>تومان</small></b></div>
    <div><span><ArrowUpRight className="expense"/>هزینه</span><b>{money(expense)} <small>تومان</small></b></div>
  </section>
}

export function Transactions({rows, edit, all, filter, setFilter, clear}) {
  const [search, setSearch] = useState('')
  const [type, setType] = useState('all')
  const [limit, setLimit] = useState(50)
  const visible = all ? rows.slice(0,5) : rows.filter(t =>
    (!filter || t.category === filter) && (type === 'all' || type === t.type) &&
    normalize([t.title, t.category, t.note, t.amount / 10].join(' ')).includes(normalize(search)))
  const result = summarize(visible)
  const sources = {'blu-alert':'اعلان بلو', blu:'صورتحساب بلو', voice:'صوتی', manual:'دستی', text:'متنی'}
  return <section className="panel transactions">
    {all ? <div className="row"><h2>تراکنش‌های اخیر</h2><button className="plain" onClick={all}>همه <ArrowLeft/></button></div> : <>
      <div className="filters">
        <label className="search"><Search/><input aria-label="جست‌وجو" type="search" value={search} placeholder="عنوان، مبلغ یا یادداشت" onChange={e => setSearch(e.target.value)}/></label>
        <select aria-label="نوع تراکنش" value={type} onChange={e => setType(e.target.value)}><option value="all">همهٔ تراکنش‌ها</option><option value="expense">هزینه</option><option value="income">درآمد</option></select>
        <select aria-label="دسته" value={filter} onChange={e => setFilter(e.target.value)}><option value="">همهٔ دسته‌ها</option>{[...new Set([...rows.map(t => t.category),filter].filter(Boolean))].map(c => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="row filter-result"><span>{fa(visible.length)} تراکنش</span><span>درآمد {money(result.income)} · هزینه {money(result.expense)} تومان</span></div>
    </>}
    {!visible.length && <Empty icon={ReceiptText}>{rows.length ? <><span>تراکنشی با این مشخصات پیدا نشد.</span><button className="plain" onClick={() => {setType('all');setSearch('');clear()}}>پاک کردن فیلترها</button></> : 'برای این ماه هنوز تراکنشی ثبت نکردی.'}</Empty>}
    {visible.slice(0,limit).map(t => <button className="record" key={t.id} onClick={() => edit(t)}>
      <span className={'tile '+t.type}>{t.type === 'expense' ? <ArrowUpRight/> : <ArrowDownLeft/>}</span>
      <span className="record-name"><b>{t.title}</b><small>{t.category} · {sources[t.source]}</small></span>
      <span className="record-number"><b className={t.type}><bdi dir="ltr">{t.type === 'expense' ? '−' : '+'}{money(t.amount)}</bdi> تومان</b><small>{shortDate(t.date)}</small></span><ChevronLeft/>
    </button>)}
    {visible.length > limit && <button className="plain" onClick={() => setLimit(limit + 50)}>نمایش بیشتر</button>}
  </section>
}

const colors = ['#5661ff','#22b8a1','#f5b54e','#fc7186','#62b2fa','#bc8dfc','#86bd56','#df804b','#6d839f','#bac4c6']
export function Breakdown({summary, show}) {
  let angle = 0
  const slices = summary.breakdown.map(([,value],i) => {
    const from = angle
    angle += value / summary.expense * 360
    return `${colors[i % colors.length]} ${from}deg ${angle}deg`
  })
  return <section className="panel breakdown"><h2>سهم هزینه‌ها</h2>
    {!slices.length ? <Empty icon={PieChart}>با ثبت اولین هزینه، سهم هر دسته رو اینجا می‌بینی.</Empty> : <>
      <div className="donut" style={{background:'conic-gradient('+slices.join(',')+')'}}><div><b>{money(summary.expense)}</b><small>تومان</small></div></div>
      {summary.breakdown.map(([category,amount],i) => <button className="legend" key={category} onClick={() => show(category)}>
        <i style={{background:colors[i % colors.length]}}/>{category}<b>{money(amount)}</b><small>{fa(amount / summary.expense * 100)}٪</small>
      </button>)}
    </>}
  </section>
}

export function Reports({summary, ledger, month, budgets, show}) {
  const score = health(summary, budgets)
  const trend = Array.from({length:6}, (_, i) => {
    const period = shiftMonth(month,i-5)
    return {period,...summarize(inMonth(ledger.transactions,period))}
  })
  const max = Math.max(1,...trend.flatMap(t => [t.income, t.expense]))
  return <><Summary summary={summary}/><div className="split">
    <div className="stack">
      <section className="panel stack"><h2>روند شش‌ماهه</h2>
        <div className="trend">{trend.map(t => <div key={t.period} title={monthName(t.period)+' · درآمد '+money(t.income)+' · هزینه '+money(t.expense)+' تومان'}>
          <div className="bars"><i style={{height:(t.income/max*100)+'%'}}/><i style={{height:(t.expense/max*100)+'%'}}/></div>
          <small>{monthName(t.period).split(' ')[0]}</small></div>)}</div>
        <div className="inline centered"><span className="income">درآمد</span><span className="expense">هزینه</span></div>
      </section>
      <section className="panel stack"><div className="row"><h2><HeartPulse/> سلامت مالی</h2>{score !== null && <strong className="score">{fa(score)} از ۱۰۰</strong>}</div>
        {score === null ? <p className="muted">برای محاسبهٔ امتیاز، درآمد ماه رو ثبت کن.</p> : <progress value={score} max={100}/>}
        <details><summary>امتیاز چطور حساب می‌شه؟</summary><p>اگه ۲۰٪ از درآمدت بمونه، امتیاز کامل پس‌انداز رو می‌گیری. با بودجهٔ ماهانه، ۷۰ امتیاز برای پس‌انداز و ۳۰ امتیاز برای سهم دسته‌هایی‌ه که از سقفشون رد نشدی. بدون بودجه فقط پس‌انداز حساب می‌شه. این یه معیار شخصیه.</p></details>
      </section>
    </div><Breakdown summary={summary} show={show}/>
  </div></>
}

export function Plans({items, budget, summary, open}) {
  const Icon = budget ? Wallet : Target
  const label = budget ? 'بودجه' : 'صندوق'
  return <section className="panel stack">
    <div className="row"><h2>{budget ? 'سقف هزینه‌ها' : 'هدف‌های پس‌انداز'}</h2><button className="button primary compact" onClick={() => open()}><Plus/>{label} جدید</button></div>
    {items.length > 0 ? <>
      <p className="muted">{budget ? 'مجموع سقف‌ها' : 'مجموع پس‌انداز'} {money(budget ? sum(items) : items.reduce((n,g) => n + g.saved, 0))} تومان</p>
      {items.map(item => {
        const amount = budget ? summary.byCategory.get(item.category) || 0 : item.saved
        const target = budget ? item.amount : item.target
        const warning = budget && amount >= target * 0.8
        return <button key={item.id} className={'plan '+(warning ? 'alert' : '')} onClick={() => open(item)}>
          <span className="row"><b>{item.category || item.title}</b><Edit3/></span>
          <span className="row"><span>{money(amount)} از {money(target)} تومان</span><b>{fa(amount/target*100)}٪</b></span>
          <progress value={Math.min(target,amount)} max={target}/>
          <small>{!budget && amount >= target ? 'به هدفت رسیدی.' : amount > target ? money(amount-target)+' تومان بیشتر از بودجه' : money(target-amount)+' تومان مونده'}</small>
        </button>
      })}
    </> : <Empty icon={Icon}>{budget ? 'برای هر دسته، سقف خرج این ماه رو مشخص کن.' : 'برای هدفی که داری یه صندوق بساز و مبلغی که کنار گذاشتی رو وارد کن.'}</Empty>}
  </section>
}
