package io.github.takiang71.firemap;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

import androidx.core.app.NotificationCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * เฟส 7 Push: รับข้อความ FCM จาก topic (scripts/fcm_notify.js ส่งแบบ data อย่างเดียว: t=หัว b=เนื้อความ u=ลิงก์ตรง c=ช่อง hs|burn)
 * แล้วสร้างการแจ้งเตือนเอง — ทำงานเหมือนกันทั้งตอนแอปเปิดอยู่และปิดอยู่ · แตะ = เปิด MainActivity พร้อม extra "ap_u" (MainActivity.openLink)
 */
public class FcmService extends FirebaseMessagingService {

    static final String EXTRA = "ap_u";

    @Override
    public void onMessageReceived(RemoteMessage m) {
        Map<String, String> d = m.getData();
        String t = d.get("t"), b = d.get("b"), u = d.get("u"), c = d.get("c");
        RemoteMessage.Notification n = m.getNotification();
        if (t == null && n != null) { t = n.getTitle(); b = n.getBody(); }
        if (t != null) show(this, t, b, u, c);
    }

    /* ใช้ topic อย่างเดียว ไม่ต้องเก็บ token ไว้ที่เซิร์ฟเวอร์ */
    @Override
    public void onNewToken(String token) { }

    static String channel(Context ctx, String c) {
        String id = "burn".equals(c) ? "burn" : "hs";
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm != null && nm.getNotificationChannel(id) == null) {
            NotificationChannel ch = new NotificationChannel(id, "burn".equals(id) ? "พื้นที่เผาไหม้รอบใหม่" : "จุดความร้อนใหม่", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("burn".equals(id) ? "รอยเผาไหม้รอบใหม่ในกลุ่มป่าดงพญาเย็น-เขาใหญ่ (สสน.)" : "จุดความร้อนใหม่ในกลุ่มป่าดงพญาเย็น-เขาใหญ่ (ชุดเดียวกับกลุ่ม Telegram)");
            nm.createNotificationChannel(ch);
        }
        return id;
    }

    static void show(Context ctx, String t, String b, String u, String c) {
        String id = channel(ctx, c);
        Intent i = new Intent(ctx, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(EXTRA, u == null ? "" : u);
        int nid = (int) (System.currentTimeMillis() & 0x7fffffff);
        PendingIntent pi = PendingIntent.getActivity(ctx, nid, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(ctx, id)
            .setSmallIcon(R.drawable.ic_stat_fire)
            .setColor(0xFFD93A1F)
            .setContentTitle(t)
            .setContentText(b == null ? "" : b)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(b == null ? "" : b))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build();
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        /* ไม่มีสิทธิ์การแจ้งเตือน (Android 13+) = ระบบไม่แสดง ไม่ต้องทำอะไร */
        try { if (nm != null) nm.notify(nid, n); } catch (SecurityException e) { }
    }
}
