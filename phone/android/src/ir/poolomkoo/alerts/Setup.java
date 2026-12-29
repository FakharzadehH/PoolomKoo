package ir.poolomkoo.alerts;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.*;
import java.text.DateFormat;
import java.util.Date;

public final class Setup extends Activity {
    private SharedPreferences prefs;
    private LinearLayout content;
    private TextView status, summary;
    private EditText server, secret;
    private Button test, toggle, forget;
    private boolean checking;
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private <T extends TextView> T add(T v,String text,int size) {
        v.setText(text); v.setTextColor(Color.rgb(27,29,48)); v.setTextSize(size);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1,-2);
        lp.topMargin = dp(12); content.addView(v,lp); return v;
    }
    private Button button(String label,View.OnClickListener action,boolean primary) {
        Button b=add(new Button(this),label,16);
        GradientDrawable bg=new GradientDrawable(); bg.setCornerRadius(dp(14));
        bg.setColor(primary ? Color.rgb(55,66,250) : Color.rgb(235,237,255)); b.setBackground(bg);
        b.setTextColor(primary?Color.WHITE:Color.rgb(43,48,173)); b.setMinHeight(dp(52));
        b.setOnClickListener(action);return b;
    }
    private EditText field(String hint,int input) {
        EditText f=add(new EditText(this),"",15);f.setHint(hint);f.setSingleLine();f.setSaveEnabled(false);
        f.setTextDirection(View.TEXT_DIRECTION_LTR);f.setInputType(input);f.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);return f;
    }
    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        prefs=Sender.preferences(this);
        ScrollView page=new ScrollView(this);
        page.setBackgroundColor(Color.WHITE);page.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        content=new LinearLayout(this);content.setOrientation(LinearLayout.VERTICAL);
        page.addView(content);content.setPadding(dp(24),dp(28),dp(24),dp(36));
        page.setOnApplyWindowInsetsListener((v,w)->{
            if (android.os.Build.VERSION.SDK_INT>=30) {
                android.graphics.Insets bars=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            } return w;
        });
        add(new TextView(this),"اعلان بلو برای پولم‌کو",24).setTypeface(Typeface.DEFAULT_BOLD);
        add(new TextView(this),"فقط مبلغ، نوع، تاریخ، ساعت و شناسهٔ تراکنش برای سرور خودت ارسال می‌شه. متن کامل اعلان، رمز و موجودی ارسال نمی‌شن.",15);
        status=add(new TextView(this),"",16);status.setTypeface(Typeface.DEFAULT_BOLD);
        server=field("نشانی دریافت اعلان",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        secret=field("کلید گوشی از پولم‌کو",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        test=button("آزمایش و ذخیرهٔ اتصال",v->verify(),true);
        add(new TextView(this),"اندروید دسترسی به همهٔ اعلان‌ها رو می‌ده. برنامه فقط اعلان‌های جدید اپ بلو رو بررسی می‌کنه. تا ارسال رو روشن نکنی، چیزی فرستاده نمی‌شه.",15);
        button("تنظیم دسترسی به اعلان‌ها",v->startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)),false);
        toggle=button("روشن کردن ارسال",v->{
            prefs.edit().putBoolean("enabled",!prefs.getBoolean("enabled",false)).apply(); update();
        },true);
        summary=add(new TextView(this),"",14);
        forget=button("قطع اتصال و پاک کردن کلید از گوشی",v->{
            prefs.edit().clear().apply();secret.setText("");server.setText("");update();
            status.setText("ارسال متوقف شد. برای باطل کردن کلید، در پولم‌کو هم اتصال رو قطع کن.");
        },false);
        setContentView(page);update();
    }
    private void verify() {
        String url=server.getText().toString().trim(), key=secret.getText().toString().trim();
        if(!Sender.valid(url,key)) { status.setText("نشانی HTTPS و کلید گوشی رو از بخش بلو در پولم‌کو کپی کن.");return; }
        checking=true;update();status.setText("در حال بررسی ارتباط با سرور…");
        Sender.IO.execute(()->{
            try { Sender.connect(prefs,url,key); } catch(Exception ignored) { }
            runOnUiThread(()->{checking=false;secret.setText("");update();
                if (!prefs.contains("wrapped")) status.setText("ارتباط برقرار نشد. اینترنت، نشانی و کلید رو بررسی کن.");});
        });
    }
    @Override protected void onResume() { super.onResume();update(); }
    private void update() {
        boolean paired=prefs.contains("wrapped");
        boolean allowed=getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(new ComponentName(this,BluListener.class));
        boolean enabled=prefs.getBoolean("enabled",false);
        server.setVisibility(paired?View.GONE:View.VISIBLE);secret.setVisibility(server.getVisibility());test.setVisibility(server.getVisibility());
        test.setEnabled(!checking);server.setEnabled(!checking);secret.setEnabled(!checking);
        forget.setVisibility(paired?View.VISIBLE:View.GONE);
        toggle.setEnabled(paired && (allowed || enabled));toggle.setAlpha(toggle.isEnabled()?1f:0.45f);
        toggle.setText(enabled?"خاموش کردن ارسال":"روشن کردن ارسال");
        if (!checking) status.setText(!paired?"۱. اتصال به سرور خودت":(allowed && enabled?"ارسال روشنه":(!allowed?"دسترسی اعلان‌ها خاموشه":"ارسال خاموشه"))+"\n"+prefs.getString("url",""));
        long last=prefs.getLong("last",0);
        summary.setText(last==0?"هنوز اعلانی ارسال نشده.":"آخرین تلاش در "+DateFormat.getDateTimeInstance().format(new Date(last))+
                (prefs.getBoolean("ok",false)?" موفق بود.":" ناموفق بود.")+"\nارسال ناموفق از زمان اتصال: "+prefs.getInt("missed",0)+"\nتراکنش‌های جاافتاده رو از صورتحساب وارد کن.");
    }
}
