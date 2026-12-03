package io.github.takiang71.firemap;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/*
 * ปลั๊กอิน Ota (ap.js เรียก) — ดาวน์โหลด/ตรวจ sha256/แตก zip บันเดิลข้อมูล แล้วใช้รอบเปิดถัดไป · ดู Ota.java
 *   info()                      → {api, cur, ok, rolledBack}
 *   install({url, sha256, v})   → ดาวน์โหลดลงแคช ตรวจ sha256 แตกไป files/ota/<v> แล้วตั้ง next = v
 *   ready()                     → ยืนยันว่าบันเดิลที่ใช้อยู่เปิดหน้าเว็บได้ (ไม่เรียก = ย้อนกลับเมื่อเปิดครั้งถัดไป) + ลบโฟลเดอร์เก่า
 */
@CapacitorPlugin(name = "Ota")
public class OtaPlugin extends Plugin {
    private static final long MAX = 64L * 1024 * 1024;

    private SharedPreferences prefs() { return getContext().getSharedPreferences(Ota.PREF, Context.MODE_PRIVATE); }

    @PluginMethod
    public void info(PluginCall call) {
        SharedPreferences p = prefs();
        JSObject r = new JSObject();
        r.put("api", Ota.API);
        r.put("cur", Ota.cur == null ? "" : Ota.cur);
        r.put("ok", p.getString("ok", ""));
        r.put("rolledBack", "1".equals(p.getString("rolledBack", null)));
        p.edit().remove("rolledBack").apply();
        call.resolve(r);
    }

    @PluginMethod
    public void ready(PluginCall call) {
        String v = Ota.cur;
        SharedPreferences p = prefs();
        SharedPreferences.Editor e = p.edit().putInt("tries", 0);
        if (v != null) e.putString("ok", v); else e.remove("ok");
        e.apply();
        String next = p.getString("next", null);
        File[] k = Ota.root == null ? null : Ota.root.listFiles();
        if (k != null) for (File f : k) {
            String n = f.getName();
            if (!n.equals(v) && !n.equals(next) && !n.endsWith(".zip")) Ota.rm(f);
        }
        call.resolve();
    }

    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url"), sha = call.getString("sha256"), v = call.getString("v");
        if (url == null || sha == null || v == null || !v.matches("[0-9a-zA-Z_-]{4,64}") || !url.startsWith("https://")) {
            call.reject("ค่าที่ส่งมาไม่ครบ/ไม่ถูกต้อง");
            return;
        }
        new Thread(() -> {
            File zip = new File(getContext().getCacheDir(), "ota-" + v + ".zip"), tmp = Ota.dir(v + ".tmp"), dst = Ota.dir(v);
            try {
                Ota.root.mkdirs();
                download(url, zip);
                String got = sha256(zip);
                if (!got.equalsIgnoreCase(sha)) throw new Exception("sha256 ไม่ตรง (" + got.substring(0, 12) + ")");
                Ota.rm(tmp);
                unzip(zip, tmp);
                if (!new File(tmp, "index.html").isFile()) throw new Exception("บันเดิลไม่มี index.html");
                Ota.rm(dst);
                if (!tmp.renameTo(dst)) throw new Exception("ย้ายโฟลเดอร์ไม่ได้");
                prefs().edit().putString("next", v).commit();
                JSObject r = new JSObject();
                r.put("v", v);
                r.put("size", zip.length());
                call.resolve(r);
            } catch (Exception ex) {
                Ota.rm(tmp);
                call.reject(String.valueOf(ex.getMessage()));
            } finally {
                zip.delete();
            }
        }).start();
    }

    private static void download(String u, File out) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setInstanceFollowRedirects(true);
        int st = c.getResponseCode();
        if (st != 200) throw new Exception("HTTP " + st);
        long n = 0;
        try (InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream o = new FileOutputStream(out)) {
            byte[] b = new byte[65536];
            int k;
            while ((k = in.read(b)) > 0) {
                n += k;
                if (n > MAX) throw new Exception("ไฟล์ใหญ่เกิน");
                o.write(b, 0, k);
            }
        } finally {
            c.disconnect();
        }
    }

    private static String sha256(File f) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[65536];
            int k;
            while ((k = in.read(b)) > 0) d.update(b, 0, k);
        }
        StringBuilder s = new StringBuilder();
        for (byte x : d.digest()) s.append(String.format("%02x", x));
        return s.toString();
    }

    private static void unzip(File zip, File to) throws Exception {
        String base = to.getCanonicalPath() + File.separator;
        long tot = 0;
        try (ZipInputStream z = new ZipInputStream(new BufferedInputStream(new FileInputStream(zip)))) {
            ZipEntry en;
            byte[] b = new byte[65536];
            while ((en = z.getNextEntry()) != null) {
                File f = new File(to, en.getName());
                if (!f.getCanonicalPath().startsWith(base)) throw new Exception("path ใน zip ออกนอกโฟลเดอร์: " + en.getName());
                if (en.isDirectory()) { f.mkdirs(); continue; }
                f.getParentFile().mkdirs();
                try (OutputStream o = new FileOutputStream(f)) {
                    int k;
                    while ((k = z.read(b)) > 0) {
                        tot += k;
                        if (tot > 4 * MAX) throw new Exception("แตกไฟล์แล้วใหญ่เกิน");
                        o.write(b, 0, k);
                    }
                }
            }
        }
    }
}
