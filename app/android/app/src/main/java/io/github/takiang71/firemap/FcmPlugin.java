package io.github.takiang71.firemap;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;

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
 * JS: Fcm.status() → {cfg, perm, topics:"hs,burn"} · Fcm.requestPermissions({permissions:['notify']}) · Fcm.sub({topic, on}) · Fcm.test({t,b,u,c})
 */
@CapacitorPlugin(name = "Fcm", permissions = { @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class FcmPlugin extends Plugin {

    static final String PREF = "ap-fcm";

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
        call.resolve(o);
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
        FcmService.show(getContext(), call.getString("t", "ทดสอบแจ้งเตือน"), call.getString("b", ""), call.getString("u", ""), call.getString("c", "hs"));
        call.resolve();
    }
}
