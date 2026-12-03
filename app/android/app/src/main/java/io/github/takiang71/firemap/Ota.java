package io.github.takiang71.firemap;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import com.getcapacitor.ProcessedRoute;
import com.getcapacitor.RouteProcessor;
import java.io.File;

/*
 * อัปเดตข้อมูลแบบ OTA (docs/android-app-plan.md เฟส 5) — สถานะ + ตัวเลือกไฟล์ของเซิร์ฟเวอร์ในเครื่อง
 * โฟลเดอร์ files/ota/<v>/ เก็บเฉพาะไฟล์ที่เปลี่ยนบ่อย (index.html ของแอป, js/, data/emb/ …) จาก _site/app/bundle.zip
 * ทุกคำขอ: มีไฟล์ใน files/ota/<cur>/ = ใช้ไฟล์นั้น · ไม่มี = ไฟล์ใน APK (assets/public) — ไฟล์ใหญ่ (แผนที่ฐาน dem15 ฯลฯ) ไม่ต้องอยู่ในบันเดิล
 * ลำดับ: OtaPlugin.install เขียน next → เปิดแอปครั้งถัดไป boot() ย้าย next → cur (ยังไม่ยืนยัน)
 *        หน้าเว็บโหลดสำเร็จ → ap.js เรียก OtaPlugin.ready() → ok = cur
 *        เปิดครั้งที่ 2 แล้ว cur ยังไม่ยืนยัน (หน้าเว็บพัง) = ย้อนกลับไป ok เดิม/ไฟล์ใน APK
 * ติดตั้ง APK ใหม่ (lastUpdateTime เปลี่ยน) = ล้าง OTA ทั้งหมด — ไฟล์ใน APK ใหม่กว่าบันเดิลเก่า
 */
public class Ota implements RouteProcessor {
    static final int API = 1;
    static final String PREF = "ap-ota";
    static String cur = null;
    static File root;

    static File dir(String v) { return new File(root, v); }

    static void rm(File f) {
        if (f == null || !f.exists()) return;
        File[] k = f.listFiles();
        if (k != null) for (File c : k) rm(c);
        f.delete();
    }

    static long apkTime(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return p.lastUpdateTime;
        } catch (Exception e) { return 0; }
    }

    /* เรียกใน MainActivity.onCreate ก่อน super.onCreate (ก่อน WebView โหลดหน้าแรก) */
    static void boot(Context c) {
        root = new File(c.getFilesDir(), "ota");
        SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        SharedPreferences.Editor e = p.edit();
        long t = apkTime(c);
        if (p.getLong("apk", -1) != t) {
            rm(root);
            e.clear().putLong("apk", t).commit();
            cur = null;
            return;
        }
        String next = p.getString("next", null), v = p.getString("cur", null), ok = p.getString("ok", null);
        int tries = p.getInt("tries", 0);
        if (next != null) {
            e.remove("next");
            if (dir(next).isDirectory()) { v = next; tries = 0; }
        }
        if (v != null && !v.equals(ok)) {
            tries++;
            if (tries > 1 || !dir(v).isDirectory()) {
                rm(dir(v));
                v = (ok != null && dir(ok).isDirectory()) ? ok : null;
                tries = 0;
                e.putString("rolledBack", "1");
            }
        }
        if (v == null) e.remove("cur"); else e.putString("cur", v);
        e.putInt("tries", tries).commit();
        cur = v;
    }

    @Override
    public ProcessedRoute process(String basePath, String path) {
        ProcessedRoute r = new ProcessedRoute();
        String v = cur;
        if (v != null && path != null && !path.contains("..")) {
            File f = new File(dir(v), path);
            if (f.isFile()) {
                r.setPath(f.getAbsolutePath());
                r.setAsset(false);
                return r;
            }
        }
        r.setPath("public" + path);
        r.setAsset(true);
        r.setIgnoreAssetPath(true);
        return r;
    }
}
