package io.github.takiang71.firemap;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.google.android.gms.tasks.Task;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * เฟส 7 Push — สมัคร/ยกเลิก topic ของ FCM (hs = จุดความร้อนใหม่, burn = พื้นที่เผาไหม้รอบใหม่)
 * ใช้ได้เมื่อ build พร้อม app/android/app/google-services.json (ไม่อยู่ใน git) · ไม่มี = status().cfg false หน้าเว็บซ่อนสวิตช์
 * แชทกับศูนย์ (25 ธ.ค. 69): ส่งเป็นรายเครื่องด้วย token (ไม่ใช่ topic) · Fcm.chat({on}) → {token} · เหตุการณ์ 'chat' {id} = แตะแจ้งเตือน, {msg:1} = มีข้อความใหม่ขณะเปิดแอปอยู่
 * JS: Fcm.status() → {cfg, perm, topics:"hs,burn", chat} · Fcm.requestPermissions({permissions:['notify']}) · Fcm.sub({topic, on}) · Fcm.test({t,b,u,c})
 */
@CapacitorPlugin(name = "Fcm", permissions = { @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class FcmPlugin extends Plugin {

    static final String PREF = "ap-fcm";
    private static FcmPlugin me;

    @Override
    public void load() { me = this; }

    static boolean chatOn(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE).getBoolean("chat", false); }

    /* แตะแจ้งเตือนแชท: เก็บเหตุการณ์ไว้จนหน้าเว็บพร้อมรับ (เปิดแอปจากที่ปิดอยู่) */
    static void chatOpen(String id) {
        if (me == null) return;
        JSObject o = new JSObject();
        o.put("id", id);
        me.notifyListeners("chat", o, true);
    }

    /* ข้อความใหม่ขณะเปิดแอปอยู่ → หน้าเว็บถามเซิร์ฟเวอร์ทันที */
    static void chatMsg() {
        if (me == null) return;
        JSObject o = new JSObject();
        o.put("msg", 1);
        me.notifyListeners("chat", o);
    }

    static boolean cfg(Context c) {
        try { return !FirebaseApp.getApps(c).isEmpty(); } catch (Throwable e) { return false; }
    }

    private SharedPreferences sp() { return getContext().getSharedPreferences(PREF, Context.MODE_PRIVATE); }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject o = new JSObject();
        o.put("cfg", cfg(getContext()));
        o.put("perm", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        o.put("topics", sp().getString("topics", ""));
        o.put("chat", chatOn(getContext()));
        call.resolve(o);
    }

    /* เปิด/ปิดแจ้งเตือนแชทของเครื่องนี้ → token ให้หน้าเว็บส่งขึ้น Worker (/desk/push) · ปิด = มีผลทันทีแม้ไม่มีเน็ต (FcmService ทิ้งข้อความ) */
    @PluginMethod
    public void chat(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (!on) {
            sp().edit().putBoolean("chat", false).apply();
            FcmService.clearChat(getContext());
        }
        if (!cfg(getContext())) { call.reject("แอปรุ่นนี้ยังไม่ได้ตั้งค่า Firebase", "nocfg"); return; }
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(r -> {
            if (!r.isSuccessful() || r.getResult() == null) { Exception e = r.getException(); call.reject(e == null ? "ขอรหัสเครื่องไม่สำเร็จ" : e.getMessage()); return; }
            if (on) sp().edit().putBoolean("chat", true).apply();
            JSObject o = new JSObject();
            o.put("token", r.getResult());
            call.resolve(o);
        });
    }

    /* นัดเวลากลับ: ตั้ง/ยกเลิกการเตือนในเครื่อง (BackAlarm) · t = เวลานัด ms เป็นข้อความ, ว่างหรือ 0 = ยกเลิก */
    @PluginMethod
    public void back(PluginCall call) {
        long t = 0;
        try { t = Long.parseLong(call.getString("t", "0")); } catch (NumberFormatException e) { }
        BackAlarm.set(getContext(), t, call.getString("n", ""));
        if (t <= 0) FcmService.clearChat(getContext());
        JSObject o = new JSObject();
        o.put("exact", BackAlarm.exact(getContext()));
        call.resolve(o);
    }

    /* เปิดหน้าตั้งค่า "การปลุกและการช่วยเตือน" ของแอปนี้ ให้เตือนนัดกลับตรงเวลา */
    @PluginMethod
    public void exact(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31) try {
            getContext().startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) { call.reject("เปิดหน้าตั้งค่าไม่ได้"); return; }
        call.resolve();
    }

    @PluginMethod
    public void sub(PluginCall call) {
        String t = call.getString("topic", "");
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", true));
        if (!"hs".equals(t) && !"burn".equals(t)) { call.reject("topic ไม่ถูกต้อง"); return; }
        if (!cfg(getContext())) { call.reject("แอปรุ่นนี้ยังไม่ได้ตั้งค่า Firebase", "nocfg"); return; }
        Task<Void> k = on ? FirebaseMessaging.getInstance().subscribeToTopic(t) : FirebaseMessaging.getInstance().unsubscribeFromTopic(t);
        k.addOnCompleteListener(r -> {
            if (!r.isSuccessful()) { Exception e = r.getException(); call.reject(e == null ? "สมัครไม่สำเร็จ" : e.getMessage()); return; }
            String cur = "," + sp().getString("topics", "") + ",";
            cur = cur.replace("," + t + ",", ",");
            if (on) cur = cur + t + ",";
            String v = cur.replaceAll("^,+|,+$", "").replaceAll(",+", ",");
            sp().edit().putString("topics", v).apply();
            JSObject o = new JSObject();
            o.put("topics", v);
            call.resolve(o);
        });
    }

    /* แจ้งเตือนทดสอบในเครื่อง (ไม่ผ่าน FCM) — ตรวจช่อง/สิทธิ์/การแตะเปิดลิงก์ */
    @PluginMethod
    public void test(PluginCall call) {
        FcmService.show(getContext(), call.getString("t", "ทดสอบแจ้งเตือน"), call.getString("b", ""), call.getString("u", ""), call.getString("c", "hs"), call.getString("g", ""));
        call.resolve();
    }
}
