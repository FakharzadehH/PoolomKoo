# Blu Bank integration

## What the public pages show

Blu Bank's [account statement guide](https://blubank.com/blog/account-statement/) explains a customer flow in the Blu app. From Home, the customer opens the statement icon beside the search icon, chooses a range of one, two, three, six, or twelve months, and requests an Excel or PDF statement.

Blu offers [open banking APIs for businesses](https://blubank.com/commercial-cooperation/). Its [open banking guide](https://blubank.com/blog/open-banking/) describes how customers can consent to sharing transaction data.

Those pages do not confirm a retail read-only API that an individual can activate for a private app. PoolomKoo therefore does not ask for a Blu password, OTP, card number, or session cookie.

## Live alerts from your phone

[Blu](https://blubank.com/) lets you choose SMS or app notifications for transaction alerts in the profile settings under «اطلاع‌رسانی». PoolomKoo accepts a short list of fields from your paired phone. [Set up Android or iPhone](../phone/README.md) to see supported new alerts in the dashboard. A connection test confirms that the phone can reach your server. It cannot verify the bank account, fetch a balance, or guarantee that an alert covers every transaction.

On Android, the companion checks that the notification came from [Blu’s Android app](https://cafebazaar.ir/app/com.samanpr.blu) before reading the text. On iPhone, choose the sender from a Blu message you already received. A sender name alone cannot prove that a message came from the bank. Turn off automatic entry when pairing if you want to review every alert first.

## Reconcile with a statement

- The user exports a statement from the Blu app and uploads `.xlsx`, `.xls`, or `.csv` to PoolomKoo.
- The server reads the first worksheet or CSV stream and returns table rows to the browser.
- The browser detects dates, descriptions, debit and credit columns, direction columns, references, and times.
- The user confirms the currency, corrects any column mapping, reviews every row, and chooses which rows to save.
- Existing statement keys are skipped. Rows that match a manual, text, voice or alert entry by date, amount, and type are shown as possible duplicates.
- The ledger stores integer rials. The dashboard formats the same values as tomans.

Use Excel for the file import. The importer cannot read PDFs.

## Path to an approved API connection

If Blu offers access for this use case, the work should follow this sequence.

1. Ask Blu whether a personal or single-user integration is eligible. Request the current API agreement, developer documentation, sandbox access, and a named technical contact.
2. Confirm the authorization method. The preferred shape is a consent screen or OAuth flow where the customer grants a read-only account scope. PoolomKoo should never collect the Blu login password in its own UI.
3. Confirm the exact resources. The minimum useful set is account identity, current balance, transaction date and time, signed amount, currency, description, merchant or terminal identifier, and a stable transaction reference.
4. Confirm the data rules. Ask whether amounts are rials or tomans, how refunds and reversals are represented, which timezone and calendar the timestamps use, and how pending transactions differ from settled transactions.
5. Store access tokens only on the private server. Encrypt tokens at rest before enabling the connector, keep them out of browser storage and logs, and provide a visible revoke and disconnect action.
6. Reuse the importer boundary. API records should be normalized into the same date, type, amount, title, reference, and time fields used by the reviewed file importer. The existing duplicate checks can then protect repeated syncs.
7. Add operational limits. The connector needs rate-limit handling, pagination, retry rules, token expiry handling, a clear sync cursor, and a way to explain a partial sync to the user.
8. Keep manual approval for the first version. Show new rows in a review screen and require confirmation before they enter the ledger. Automatic background import can wait until the bank's transaction identifiers and reversal rules are clear.

## Questions for Blu

- Is a private, single-user application eligible for the open banking program?
- Is there a sandbox and a documented read-only scope for balances and settled transactions?
- Does Blu support customer consent and revocation for an application of this type?
- Which account and transaction fields are available, and what are their units and timestamp rules?
- Are merchant IDs, terminal IDs, stable transaction references, refunds, reversals, and pending states available?
- What authentication, token storage, redirect, certificate, and IP allowlist requirements apply?
- What rate limits, pagination rules, webhook options, retention rules, and support channels apply?
- Are there partnership fees or contractual requirements for a personal deployment?

## Persian email draft

Send this to the partnership contact only after checking the current address on Blu's official website.

```text
موضوع
درخواست اطلاعات همکاری برای دسترسی خواندنی به گردش حساب شخصی

سلام،

من برای استفاده شخصی روی یک سرور خصوصی، ابزاری به نام «پولم‌کو» می‌سازم. هدف آن ثبت و تحلیل دخل‌وخرج شخصی است. در حال حاضر کاربر از داخل اپ بلو صورتحساب می‌گیرد و فایل اکسل را به صورت دستی وارد می‌کند.

می‌خواستم بدانم آیا برای یک برنامه تک‌کاربره و استفاده شخصی، امکان دریافت API یا وب‌سرویس بانکداری باز با دسترسی فقط خواندنی به مانده و گردش حساب وجود دارد؟ اگر بله، لطفاً شرایط احراز هویت، محیط آزمایشی، شیوه اعلام رضایت و لغو دسترسی، فیلدهای قابل دریافت، واحد مبلغ، شناسه پایدار تراکنش، محدودیت درخواست و هزینه احتمالی را بفرمایید.

من رمز ورود، کد یک‌بارمصرف یا اطلاعات کارت را در اختیار برنامه نمی‌گذارم و مایل هستم دسترسی فقط با رضایت کاربر و در محدوده خواندنی انجام شود.

با تشکر
[نام و اطلاعات تماس]
```

No request has been sent from PoolomKoo. Phone alerts and statement import work independently of the partnership process.
