package ir.poolomkoo.alerts;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

public final class BluListener extends NotificationListenerService {
    @Override public void onNotificationPosted(StatusBarNotification notice) {
        if (!BluAlert.PACKAGE.equals(notice.getPackageName())) return;
        SharedPreferences prefs = Sender.preferences(this);
        if (!prefs.getBoolean("enabled",false)) return;
        Notification notification = notice.getNotification();
        if ((notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        Bundle extras = notification.extras;
        if (extras == null) return;
        CharSequence body = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        if (body == null || body.length() == 0) body = extras.getCharSequence(Notification.EXTRA_TEXT);
        if (body == null || body.length() > 640) return;
        String title = extras.getCharSequence(Notification.EXTRA_TITLE, "").toString();
        if (title.length() > 120) return;
        BluAlert event = BluAlert.parse(title + "\n" + body, notice.getPostTime());
        if (event != null) Sender.IO.execute(() -> Sender.deliver(prefs, event));
    }
}
