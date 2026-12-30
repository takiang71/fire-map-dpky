package io.github.takiang71.firemap;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * เฟส 7 Push: รับข้อความ FCM จาก topic (scripts/fcm_notify.js ส่งแบบ data อย่างเดียว: t=หัว b=เนื้อความ u=ลิงก์ตรง c=ช่อง hs|burn)
 * c=chat (25 ธ.ค. 69) = แชทกับศูนย์ ส่งรายเครื่องจาก Worker fire-layers · g=ป้ายรวม (เรื่องเดียวกันแทนที่อันเดิม) · k=test แสดงแม้เปิดแอปอยู่ · ไม่มีเนื้อหาแชท
 * แล้วสร้างการแจ้งเตือนเอง — ทำงานเหมือนกันทั้งตอนแอปเปิดอยู่และปิดอยู่ · แตะ = เปิด MainActivity พร้อม extra "ap_u" (MainActivity.openLink)
 */
public class FcmService extends FirebaseMessagingService {

    static final String EXTRA = "ap_u";

    @Override
    public void onMessageReceived(RemoteMessage m) {
        Map<String, String> d = m.getData();
        String t = d.get("t"), b = d.get("b"), u = d.get("u"), c = d.get("c"), g = d.get("g");
        if ("chat".equals(c)) {
            if (!FcmPlugin.chatOn(this)) return;
            /* เปิดแอปอยู่ = หน้าเว็บส่งเสียงและขึ้นแถบเอง ไม่แจ้งซ้ำ */
            if (MainActivity.front && !"test".equals(d.get("k"))) { FcmPlugin.chatMsg(); return; }
        }
        RemoteMessage.Notification n = m.getNotification();
        if (t == null && n != null) { t = n.getTitle(); b = n.getBody(); }
        if (t != null) show(this, t, b, u, c, g);
    }

    /* จุดความร้อน/พื้นที่เผาไหม้ใช้ topic · แชทใช้ token: หน้าเว็บส่ง token ขึ้น Worker ใหม่ทุกครั้งที่เปิดแอป (qchPu) */
    @Override
    public void onNewToken(String token) { }

    static String channel(Context ctx, String c) {
        String id = "burn".equals(c) ? "burn" : "chat".equals(c) ? "chat" : "hs";
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm != null && nm.getNotificationChannel(id) == null) {
            NotificationChannel ch = new NotificationChannel(id, "chat".equals(id) ? "แชทกับศูนย์" : "burn".equals(id) ? "พื้นที่เผาไหม้รอบใหม่" : "จุดความร้อนใหม่", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("chat".equals(id) ? "ข้อความใหม่ในแชทระหว่างหน้างานกับศูนย์" : "burn".equals(id) ? "รอยเผาไหม้รอบใหม่ในกลุ่มป่าดงพญาเย็น-เขาใหญ่ (สสน.)" : "จุดความร้อนใหม่ในกลุ่มป่าดงพญาเย็น-เขาใหญ่ (ชุดเดียวกับกลุ่ม Telegram)");
            if ("chat".equals(id)) { ch.enableVibration(true); ch.setVibrationPattern(new long[] { 0, 250, 120, 250 }); }
            nm.createNotificationChannel(ch);
        }
        return id;
    }

    static void show(Context ctx, String t, String b, String u, String c, String g) { show(ctx, t, b, u, c, g, null); }

    /* acts = ปุ่มบนแจ้งเตือน {ข้อความ, ลิงก์} — แตะแล้วเปิดแอปไปทำรายการนั้น (BackAlarm) */
    static void show(Context ctx, String t, String b, String u, String c, String g, String[][] acts) {
        boolean tag = g != null && !g.isEmpty();
        String id = channel(ctx, c);
        Intent i = new Intent(ctx, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(EXTRA, u == null ? "" : u);
        int nid = tag ? g.hashCode() : (int) (System.currentTimeMillis() & 0x7fffffff);
        PendingIntent pi = PendingIntent.getActivity(ctx, nid, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, id)
            .setSmallIcon(R.drawable.ic_stat_fire)
            .setColor(0xFFD93A1F)
            .setContentTitle(t)
            .setContentText(b == null ? "" : b)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(b == null ? "" : b))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory("chat".equals(id) ? NotificationCompat.CATEGORY_MESSAGE : null)
            .setAutoCancel(true)
            .setContentIntent(pi);
        if (acts != null) for (String[] a : acts) {
            Intent x = new Intent(ctx, MainActivity.class).setAction(a[1]).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra(EXTRA, a[1]);
            nb.addAction(0, a[0], PendingIntent.getActivity(ctx, a[1].hashCode(), x, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        Notification n = nb.build();
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        /* ไม่มีสิทธิ์การแจ้งเตือน (Android 13+) = ระบบไม่แสดง ไม่ต้องทำอะไร */
        try { if (nm != null) nm.notify(tag ? g : null, tag ? 1 : nid, n); } catch (SecurityException e) { }
    }

    /* เปิดแอปแล้ว/ปิดสวิตช์ = เอาแจ้งเตือนแชทที่ค้างออก (ในแอปมีเลขบนปุ่มแชทอยู่แล้ว) */
    static void clearChat(Context ctx) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        for (StatusBarNotification x : nm.getActiveNotifications()) if (x.getTag() != null && x.getTag().startsWith("qc-")) nm.cancel(x.getTag(), x.getId());
    }
}
