# Receive Blu transaction alerts

Open your private PoolomKoo site over HTTPS on the phone that receives [Blu transaction alerts](https://blubank.com/). Choose **بلو و پشتیبان** in the dashboard, or open the path `/app#bank`. On a small screen the tab says **بلو**.

1. Choose your phone in **اعلان‌های بلو**. Leave **ثبت خودکار تراکنش‌های جدید** on to include new alerts in your totals immediately. Turn it off to review every alert first.
2. Choose **ساخت کلید**. Copy the address and the phone key into the companion below. Verify the address belongs to your server and ends with `/api/blu/alerts`. The page hides the key after five minutes. If you leave before saving it, disconnect and start over.
3. Run the connection check on your phone. **گوشی تأیید شد** means the server received the test. The test creates no transactions. Confirm that the next actual Blu alert appears with the right amount, direction and date. You can edit its title or category from the dashboard.

## Android 9 and later

- In Blu, open your profile, then **اطلاع‌رسانی**. Choose notification delivery for transactions. Allow Blu to display its notifications.
- Download the APK from the authenticated dashboard. Check the app name **اعلان بلو برای پولم‌کو**. Paste the HTTPS address and phone key. Tap **آزمایش و ذخیرهٔ اتصال**.
- Read the Android notification access prompt. This OS permission covers notifications from other apps too. The [listener](android/src/ir/poolomkoo/alerts/BluListener.java) checks the [Blu package name](https://cafebazaar.ir/app/com.samanpr.blu) before accessing text. It skips group summaries. The app requests no SMS or accessibility access. If you prefer to keep notification access off, use a statement file.
- Enable forwarding in the companion with **روشن کردن ارسال**. You can pause it at any time. Check the last delivery and failed count by opening the companion. Unsent alerts are not stored for later forwarding.

## iPhone with Shortcuts

- Choose SMS for transaction alerts under **اطلاع‌رسانی** in Blu. The [Message trigger](https://support.apple.com/guide/shortcuts/communication-triggers-apdd711f9dff/ios) uses incoming texts. It cannot react to the bank app’s push notifications.
- Download the signed Shortcut from PoolomKoo in Safari. Open it from Files, review the actions and fill in the two import questions. Run **PoolomKoo** once without input and allow the connection to your own server. The shortcut stores the device key in a Text action. Anyone who can view or share the configured shortcut can see it. Keep it private and consider your iCloud sync settings.
- In Shortcuts, create a personal automation for **Message**. Select the sender used by Blu on your phone and enter **حساب شما** in **Message Contains**. Both conditions must match. Select [automatic execution](https://support.apple.com/guide/shortcuts/apd602971e63/ios) if supported. Tap **New Blank Automation**, add **Run Shortcut**, select **PoolomKoo**, and pass the incoming message’s **Content** as its input. Save the automation. If the bank sender cannot be selected, use a statement file.
- Apple may ask for permission the first time a shortcut runs. If the connection check works but a transaction is missing, check the selected sender, message input, automation permissions and the actual wording of the alert.

## What reaches the ledger

Both companions filter locally for completed Persian deposits and withdrawals, such as «به حساب شما نشست» and «از حساب شما پرید». They send an event fingerprint, amount, currency, direction, date and time over HTTPS. They omit the name, balance, message text and bank credentials. The iPhone filter expects a complete message including time and date. Android uses the posting time in Tehran if the alert has no timestamp. These filters use [public example formats](https://github.com/doxigo/muchToman/blob/main/app/src/test/resources/sms/blu.json). A different format may be skipped.

The page checks every three seconds while visible and refreshes on return. Automatic entries appear as **اعلان بلو**. A repeated event ID is ignored. If a different alert has the same amount, direction and date as a saved entry, it waits under **منتظر بررسی**. Choose **ثبت جداگانه** for a real second transaction or **رد کردن** to dismiss it. Pending amounts stay out of the totals. An alert is not proof of settlement. SMS may be spoofed and a transfer between your own accounts can look like income or spending. Compare against your statement periodically, especially after connectivity problems. This feed cannot fetch historical transactions or your account balance.

The server accepts one paired phone at a time. The key can submit alerts and connection checks only. A person with a copy could add false alerts. To invalidate it, choose **قطع اتصال** on the site and confirm. Then clear the key in the Android app or delete the configured Shortcut and automation. Revoking a key keeps the ledger and pending reviews. The SQLite database stores a digest of the phone key, receipt identifiers and pending entries. Only saved ledger entries are included in JSON backups. A reverse proxy that terminates TLS can read forwarded data and authorization headers.

## Build for another self-hosted instance

Run the relevant command at the repository root. Place the resulting files under `phone/build/` beside `server/` on the host. The dashboard detects available downloads. Keep the folder outside the web root. The API serves these files after dashboard authentication. Preserve the Authorization header on the reverse proxy. The alert endpoint uses a separate bearer key, so a second Basic Auth gate in front of that endpoint would reject the phone.

### Android

Install JDK 17, Android SDK platform 36, Build Tools 36.0.0, OpenSSL and zip. Set JAVA_HOME and ANDROID_HOME. The build runs the parser tests before packaging. It creates a local APK signing key in the home directory on the first run. Keep `~/.config/poolomkoo/android-signing/` private and back it up if you plan to distribute updates to your own devices.

```sh
phone/android/build.sh
```

### iPhone

On macOS, install [Cherri](https://github.com/electrikmilk/cherri) v3.0.1 and use Apple’s Shortcuts signing command. The source has placeholders for your URL and phone key. Enter them only during import.

```sh
go install github.com/electrikmilk/cherri/v3@v3.0.1
PATH="$(go env GOPATH)/bin:$PATH" phone/ios/build.sh
```
