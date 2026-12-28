import React, {useState} from 'react'
import { ArrowUpLeft, ChartColumn, ChevronDown, FileSpreadsheet, HeartPulse, Menu, Mic, PiggyBank, ShieldCheck, Wallet, X } from 'lucide-react'

const links = {features:'ویژگی‌ها', steps:'چطور کار می‌کنه؟', install:'نصب', faq:'سؤالات متداول', blu:'اتصال به بلو'}
const features = [
  [Mic, 'ثبت صوتی فارسی', 'بگو «دیروز دویست هزار تومن بنزین زدم». پولم‌کو مبلغ و تاریخ رو از جمله‌ات درمیاره و دستهٔ رفت‌وآمد رو پیشنهاد می‌ده.', 'voice'],
  [Wallet, 'بودجهٔ ماهانه', 'برای هر دسته سقف بذار. وقتی به سقف بودجه نزدیک بشی، توی دفترت می‌بینی چقدر دیگه می‌تونی خرج کنی.', 'budgets'],
  [PiggyBank, 'صندوق‌های پس‌انداز', 'برای سفر یا خرید بعدی‌ات یه صندوق بساز. هر بار که پول کنار می‌ذاری، ببین چقدر تا هدفت مونده.', 'goals'],
  [HeartPulse, 'امتیاز سلامت مالی', 'ببین این ماه چه سهمی از درآمدت رو نگه داشتی و توی چند دسته زیر سقف بودجه موندی.', 'reports'],
  [ChartColumn, 'گزارش دخل‌وخرج', 'ماه رو انتخاب کن تا سهم هر دسته از خرج‌هات رو ببینی. روی هر دسته بزن تا به ریز تراکنش‌هاش برسی.', 'reports'],
  [FileSpreadsheet, 'خروجی اکسل', 'تاریخچهٔ تراکنش‌ها، بودجه‌ها و موجودی صندوق‌هات رو در سه برگهٔ یک فایل اکسل بگیر.', 'bank'],
]
const steps = [
  ['بگو چی خریدی', 'روی میکروفون بزن و بگو «امروز صد و پنجاه هزار تومن قهوه خریدم». برای پایان ضبط دوباره بزن.'],
  ['مبلغ رو چک کن', 'متن صدات و جزئیات خرج رو می‌بینی. اگه لازم بود، مبلغ یا دسته رو تغییر بده و ثبت کن.'],
  ['گزارشت رو ببین', 'حالا ۱۵۰ هزار تومان به هزینه‌های کافه و رستوران این ماه اضافه شده.'],
]
const faq = [
  ['چطور با صدا خرج‌هام رو ثبت کنم؟','روی «ثبت با صدا» بزن و دسترسی میکروفون رو بده. بعد از ضبط می‌تونی متن رو اصلاح کنی. تا وقتی تأیید نکنی، تراکنشی ثبت نمی‌شه.'],
  ['اگه نتونم حرف بزنم چی؟','توی دفتر، جمله‌ات رو بنویس یا با «ثبت دستی» خودت مبلغ و دسته رو انتخاب کن.'],
  ['صدام کجا پردازش می‌شه؟','مدل Whisper روی همون سیستمی اجرا می‌شه که پولم‌کو رو میزبانی می‌کنه. پولم‌کو فایل صدا رو ذخیره نمی‌کنه.'],
  ['مبلغ‌ها به ریاله یا تومان؟','توی دفتر همه‌چیز رو به تومان می‌بینی. برای اینکه حتی یک ریال هم گرد نشه، مبلغ‌ها به ریال ذخیره می‌شن و خروجی اکسل هم ریالیه.'],
  ['چطور از دفترم پشتیبان بگیرم؟','توی بخش «بلو و پشتیبان» روی «دریافت پشتیبان» بزن. فایل رو جای امن نگه دار. برای برگردوندن دفتر از همون بخش استفاده کن.'],
]

function Section({id, label, title, children, centered = false}) {
  return <section id={id} className={'landing-block' + (centered ? ' centered' : '')}>
    <div className="eyebrow">{label}</div><h2>{title}</h2>{children}
  </section>
}
const Open = ({compact}) => <a className={'button primary' + (compact ? ' compact' : '')} href="/app">{compact ? 'ورود به دفتر' : 'ورود به پولم‌کو'} <ArrowUpLeft/></a>

export default function Landing({brand, toggle}) {
  const [menu, setMenu] = useState(false)
  const [os, setOS] = useState('android')
  const [expanded, setExpanded] = useState(0)
  return <div className="landing">
    <a className="skip" href="#content">رفتن به محتوا</a>
    <header className="top"><div className="wrap header-row">
      {brand}
      <nav className={menu ? 'menu visible' : 'menu'} aria-label="منوی اصلی">
        {Object.entries(links).map(([id,label]) => <a key={id} href={'#'+id} onClick={() => setMenu(false)}>{label}</a>)}
      </nav>
      <div className="inline">{toggle}<Open compact/><button className="circle mobile-menu" onClick={() => setMenu(!menu)} aria-label="منو" aria-expanded={menu}>{menu ? <X/> : <Menu/>}</button></div>
    </div></header>
    <main id="content">
      <section className="hero">
        <div className="tag"><i/>دستیار صوتی مدیریت دخل‌وخرج</div>
        <h1>دخل‌وخرجت رو<span><em>با یه جمله</em> ثبت کن</span></h1>
        <p>پول به حسابت اومده یا چیزی خریدی؟ به پولم‌کو بگو. مبلغ و دستهٔ تراکنش رو تشخیص می‌ده و بعد از تأییدت توی دفترت ثبت می‌کنه.</p>
        <div className="actions"><Open/><a className="button" href="/app#voice"><Mic/>ثبت با صدا</a></div>
        <small>نسخهٔ شخصی پولم‌کو با پردازش صدا روی سرور خودت</small>
        <div className="benefits"><span><Mic/>ثبت صوتی فارسی</span><span><ChartColumn/>دسته‌بندی و گزارش خودکار</span><span><ShieldCheck/>بدون نیاز به رمز بانکی</span></div>
      </section>
      <div className="wrap">
        <Section id="features" label="امکانات اصلی" title="پولت از کجا اومد و کجا خرج شد؟">
          <p>از قهوهٔ صبح تا اجارهٔ خونه، هر خرجی که ثبت کنی توی گزارش همون ماه میاد.</p>
          <div className="feature-grid">{features.map(([Icon,title,body,page]) => <a key={title} href={'/app#'+page}>
            <span className="tile"><Icon/></span><h3>{title}</h3><p>{body}</p>
          </a>)}</div>
        </Section>
        <Section id="steps" label="نحوهٔ کار" title="از یه جمله تا گزارش ماهانه">
          <ol className="steps">{steps.map(([title,body],i) => <li key={title}><b>۰{'۱۲۳'[i]}</b><h3>{title}</h3><p>{body}</p></li>)}</ol>
        </Section>
        <section className="landing-block example"><div><div className="eyebrow">یه مثال</div><h2>«سی و پنج میلیون حقوق گرفتم»</h2><p>این جمله رو توی دفترت امتحان کن. قبل از ثبت می‌تونی جزئیاتش رو عوض کنی.</p></div><a className="button" href="/app#example">امتحان این جمله <ArrowUpLeft/></a></section>
        <Section id="install" label="نصب وب‌اپ" title="پولم‌کو روی گوشی" centered>
          <p>اول آدرس خصوصی سرورت رو با اتصال امن روی گوشی باز کن.</p>
          <div className="switch">{['android','ios'].map(key => <button key={key} aria-pressed={key === os} onClick={() => setOS(key)}>{key === 'ios' ? 'iOS' : 'اندروید'}</button>)}</div>
          <p className="os-help">{os === 'ios' ? 'در سافاری روی Share بزن و Add to Home Screen رو انتخاب کن.' : 'از منوی سه‌نقطهٔ کروم گزینهٔ «افزودن به صفحهٔ اصلی» رو انتخاب کن.'}</p>
          <Open/>
        </Section>
        <Section id="faq" label="سؤالات متداول" title="دربارهٔ پولم‌کو" centered>
          <div className="faq">{faq.map(([q,a],i) => <div key={q}><button aria-expanded={i === expanded} onClick={() => setExpanded(i === expanded ? -1 : i)}>{q}<ChevronDown/></button>{expanded === i && <p>{a}</p>}</div>)}</div>
        </Section>
        <Section id="blu" label="بلوبانک سامان" title="گردش حسابت رو از بلو بیار" centered>
          <p>از بخش «صورتحساب» اپ بلو فایل اکسل بگیر. توی پولم‌کو، مبلغ‌ها و ردیف‌های تکراری رو بررسی کن و فقط تراکنش‌های دلخواهت رو وارد کن.</p>
          <a className="button" href="/app#bank">ورود صورتحساب بلو <ArrowUpLeft/></a>
        </Section>
        <section className="landing-block centered"><h2>امروز چی خریدی؟</h2><div className="actions"><Open/><a className="button" href="/app#voice"><Mic/>ثبت با صدا</a></div></section>
      </div>
    </main>
    <footer><div className="wrap header-row">{brand}<span>دفتر مالی شخصی PoolomKoo</span><a href="/app#bank">حریم خصوصی و پشتیبان</a></div></footer>
  </div>
}
