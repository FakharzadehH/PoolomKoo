export async function request(path, body, method = body === undefined ? 'GET' : 'POST') {
  const headers = {'X-PoolomKoo':'1'}
  if (method === 'PUT') {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  let response
  try {
    response = await fetch('/api/' + path, {body, method, headers, signal: AbortSignal.timeout(path === 'blu/status' ? 12000 : 90000)})
  } catch {
    throw new Error('ارتباط با سرور پولم‌کو قطع شد. دوباره امتحان کن.')
  }
  if (!response.ok) {
    if (path.startsWith('blu/') && response.status === 409) throw new Error('وضعیت تغییر کرده. دوباره بررسی کن.')
    const messages = {
      401:'برای ورود، صفحه رو دوباره باز کن.',
      403:'اجازهٔ دسترسی به این سرور رو نداری.',
      409:'دفترت توی پنجرهٔ دیگه‌ای تغییر کرده. این تغییر ذخیره نشد. صفحه رو تازه کن.',
      413:'حجم فایل زیاده یا صدا بیشتر از ۴۰ ثانیه‌ست.',
      422:'مقدارها رو بررسی کن. چیزی ذخیره نشد.',
      503:'مدل روی سرور آماده نیست. دستور نصب مدل رو از راهنما اجرا کن.',
    }
    if (path === 'transcribe' && [400,422].includes(response.status)) throw new Error('صدا واضح نبود. دوباره ضبط کن یا جمله‌ات رو بنویس.')
    if (path.startsWith('statement') && response.status === 400) throw new Error('فایل باز نشد. صورتحساب اکسل بدون رمز یا فایل CSV با کدگذاری UTF-8 رو انتخاب کن.')
    throw new Error(messages[response.status] || 'سرور درخواست رو انجام نداد. دوباره امتحان کن.')
  }
  return response.json()
}
