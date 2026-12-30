package io.github.takiang71.firemap;

import android.app.Activity;

import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.Collections;

/**
 * สำรองข้อมูลขึ้น Google Drive ในแอป (BUP, docs/arch/ui/45-bup.md) — ขอสิทธิ์ผ่าน Google Play services เพราะ Google ไม่ให้ล็อกอินใน WebView
 * ขอ drive.file อย่างเดียว · ไม่มีรหัสในโค้ด: Google จับคู่จากชื่อแพ็กเกจ + SHA-1 ของกุญแจที่เซ็น (OAuth client ชนิด Android, docs/google-drive.md)
 * JS: GDrive.token({ask}) → {token} หรือ {need:true} เมื่อต้องให้ผู้ใช้กดแต่ ask=false · clear({token}) · revoke({token})
 * code ที่ reject: cancel / scope / เลขของ ApiException (10 = ยังไม่ลงทะเบียน, 7 = ไม่มีเน็ต) · ห้ามเขียนโทเคนลง log
 */
@CapacitorPlugin(name = "GDrive")
public class GDrivePlugin extends Plugin {

    static final String SCOPE = "https://www.googleapis.com/auth/drive.file";
    private ActivityResultLauncher<IntentSenderRequest> ui;
    private PluginCall wait;

    @Override
    public void load() {
        ui = bridge.registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), this::back);
    }

    @PluginMethod
    public void token(PluginCall call) {
        boolean ask = Boolean.TRUE.equals(call.getBoolean("ask", false));
        AuthorizationRequest q = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(SCOPE))).build();
        Identity.getAuthorizationClient(getActivity()).authorize(q).addOnSuccessListener(r -> {
            if (!r.hasResolution()) { done(call, r); return; }
            if (!ask) { JSObject o = new JSObject(); o.put("need", true); call.resolve(o); return; }
            if (wait != null) wait.reject("เริ่มขอสิทธิ์ใหม่", "cancel");
            wait = call;
            try {
                ui.launch(new IntentSenderRequest.Builder(r.getPendingIntent().getIntentSender()).build());
            } catch (Exception e) { wait = null; fail(call, e); }
        }).addOnFailureListener(e -> fail(call, e));
    }

    /* กลับจากหน้าต่างเลือกบัญชี/อนุญาตของ Google */
    private void back(ActivityResult a) {
        PluginCall call = wait;
        wait = null;
        if (call == null) return;
        try {
            done(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(a.getData()));
        } catch (ApiException e) {
            if (e.getStatusCode() == CommonStatusCodes.CANCELED) call.reject(String.valueOf(e.getMessage()), "cancel"); else fail(call, e);
        } catch (Exception e) {
            if (a.getResultCode() != Activity.RESULT_OK) call.reject("ปิดหน้าต่างก่อนอนุญาต", "cancel"); else fail(call, e);
        }
    }

    private void done(PluginCall call, AuthorizationResult r) {
        if (r.getAccessToken() == null) { call.reject("Google ไม่ส่งสิทธิ์กลับมา", "empty"); return; }
        if (!r.getGrantedScopes().contains(SCOPE)) { call.reject("ไม่ได้อนุญาต Google Drive", "scope"); return; }
        JSObject o = new JSObject();
        o.put("token", r.getAccessToken());
        call.resolve(o);
    }

    private void fail(PluginCall call, Exception e) {
        call.reject(String.valueOf(e.getMessage()), e instanceof ApiException ? String.valueOf(((ApiException) e).getStatusCode()) : "err");
    }

    /* โทเคนที่ Drive ปฏิเสธ (401): ล้างจากแคชของเครื่อง ครั้งถัดไปได้ตัวใหม่ */
    @PluginMethod
    public void clear(PluginCall call) {
        String t = call.getString("token", "");
        if (t.isEmpty()) { call.resolve(); return; }
        Identity.getAuthorizationClient(getActivity()).clearToken(ClearTokenRequest.builder().setToken(t).build()).addOnSuccessListener(v -> call.resolve()).addOnFailureListener(e -> fail(call, e));
    }

    /* เลิกเชื่อม: ถอนสิทธิ์ที่ Google (ผลเหมือนปุ่มเดียวกันบนเว็บ) แล้วล้างแคชของเครื่อง */
    @PluginMethod
    public void revoke(PluginCall call) {
        String t = call.getString("token", "");
        if (t.isEmpty()) { call.resolve(); return; }
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL("https://oauth2.googleapis.com/revoke").openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(15000);
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                try (OutputStream o = c.getOutputStream()) { o.write(("token=" + URLEncoder.encode(t, "UTF-8")).getBytes("UTF-8")); }
                int s = c.getResponseCode();
                /* 400 = โทเคนหมดอายุ/ถอนไปแล้ว */
                if (s != 200) { call.reject("Google ตอบ " + s, "http" + s); return; }
                clear(call);
            } catch (Exception e) { fail(call, e); } finally { if (c != null) c.disconnect(); }
        }).start();
    }
}
