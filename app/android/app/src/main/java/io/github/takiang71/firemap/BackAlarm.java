package io.github.takiang71.firemap;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

/**
 * นัดเวลากลับ (30 ธ.ค. 69): เตือนจากในเครื่องก่อนถึงเวลา 15 นาที และเมื่อถึงเวลา — ดังแม้ปิดแอปและไม่มีสัญญาณ
 * หน้าเว็บสั่งผ่าน Fcm.back({t, n}) (t = เวลานัด ms, 0 = ยกเลิก) · เก็บใน SharedPreferences แล้วตั้งใหม่หลังรีสตาร์ตเครื่องหรืออัปเดตแอป
 * มีสิทธิ์ "การปลุกและการช่วยเตือน" (Android 12+) = setExactAndAllowWhileIdle ตรงเวลา
 * ไม่มีสิทธิ์ = ตั้งสองแบบคู่กัน: setWindow (ช้าได้ ≤10 นาที แต่ถูกพักเมื่อเครื่องหลับลึก) + setAndAllowWhileIdle (ปลุกจากหลับลึกได้ แต่ระบบเลื่อนได้ถึง 1 ชม. — วัดจริง 30 ธ.ค. 69) · อันแรกที่มาถึงแสดง อีกอันเงียบ
 * ป้าย "qc-back" ตรงกับแจ้งเตือนที่ Worker ส่งมาเมื่อมีสัญญาณ = แทนที่กัน ไม่ขึ้นซ้อน
 */
public class BackAlarm extends BroadcastReceiver {

    private static final String PREF = "ap-back", W = "w", PERM = "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED";
    private static final long PRE = 15 * 60000L, WIN = 10 * 60000L, OLD = 12 * 3600000L;

    static SharedPreferences sp(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

    static void set(Context c, long t, String n) {
        sp(c).edit().putLong("t", t).putString("n", n == null ? "" : n).apply();
        arm(c);
    }

    private static PendingIntent pi(Context c, int w) {
        return PendingIntent.getBroadcast(c, 7100 + w, new Intent(c, BackAlarm.class).putExtra(W, w), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /* ตั้งเวลาแบบตรงเวลาได้ไหม (Android 14+ ผู้ใช้ต้องเปิดสิทธิ์เองในการตั้งค่า) */
    static boolean exact(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        return am != null && (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms());
    }

    static void arm(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        long t = sp(c).getLong("t", 0), now = System.currentTimeMillis();
        boolean ex = exact(c);
        for (int w = 0; w < 2; w++) {
            long at = w == 0 ? t - PRE : t;
            am.cancel(pi(c, w));
            am.cancel(pi(c, w + 2));
            if (t <= 0 || at <= now) continue;
            if (ex) try { am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi(c, w)); continue; } catch (SecurityException e) { }
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi(c, w));
            am.setWindow(AlarmManager.RTC_WAKEUP, at, WIN, pi(c, w + 2));
        }
    }

    @Override
    public void onReceive(Context c, Intent i) {
        long t = sp(c).getLong("t", 0), late = System.currentTimeMillis() - t;
        String a = i.getAction();
        if (a != null) {
            if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a) && !PERM.equals(a)) return;
            arm(c);
            /* เครื่องปิดอยู่ตอนถึงเวลา = เตือนทันทีที่เปิดเครื่อง */
            if (!Intent.ACTION_BOOT_COMPLETED.equals(a) || t <= 0 || late < 0 || late > OLD) return;
        }
        /* เปิดแอปอยู่ = หน้าเว็บส่งเสียงและขึ้นแถบเอง */
        if (t <= 0 || late < -PRE - 60000L || MainActivity.front) return;
        /* ขั้นเดียวกันของนัดเดียวกันแสดงครั้งเดียว */
        String k = t + (late < 0 ? "p" : "d");
        if (k.equals(sp(c).getString("s", ""))) return;
        sp(c).edit().putString("s", k).commit();
        String s = MainActivity.SITE + "?qc=back";
        FcmService.show(c, late < 0 ? "อีก " + Math.max(1, Math.round(-late / 60000.0)) + " นาทีถึงเวลานัดกลับ" : "ถึงเวลานัดกลับแล้ว",
            sp(c).getString("n", ""), s, "chat", "qc-back", new String[][] { { "กลับถึงแล้ว", s + "ok" }, { "เลื่อน 1 ชม.", s + "1" }, { "เลื่อน 2 ชม.", s + "2" } });
    }
}
