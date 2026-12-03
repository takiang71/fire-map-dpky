package io.github.takiang71.firemap;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /* ลิงก์ตรงจากการแจ้งเตือน (เฟส 7) รับเฉพาะของเว็บนี้ แล้วเปิดหน้าในเครื่องด้วย query เดิม (?hs= ?bb=&pts= ?burn=) */
    static final String SITE = "https://takiang71.github.io/fire-map-dpky/";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        /* ปลั๊กอินที่เขียนเองในแอป (ไม่ได้มาจาก npm) ต้องลงทะเบียนก่อน super.onCreate */
        registerPlugin(PrintPlugin.class);
        registerPlugin(ApPermPlugin.class);
        registerPlugin(OtaPlugin.class);
        registerPlugin(FcmPlugin.class);
        /* เฟส 5 OTA: เลือกบันเดิลข้อมูล (หรือย้อนกลับ) ก่อน WebView โหลดหน้าแรก แล้วให้เซิร์ฟเวอร์ในเครื่องอ่านไฟล์ผ่าน Ota */
        Ota.boot(getApplicationContext());
        bridgeBuilder.setRouteProcessor(new Ota());
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        openLink(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openLink(intent);
    }

    /* query ที่ยอมรับ: ตัวอักษร/ตัวเลขและ _ . , ; = & % - เท่านั้น (ลิงก์ตรงของเว็บ) — อย่างอื่นเปิดหน้าแรกเฉยๆ */
    static String linkQuery(String u) {
        if (u == null || !u.startsWith(SITE)) return null;
        String r = u.substring(SITE.length());
        if (r.startsWith("index.html")) r = r.substring(10);
        if (r.isEmpty()) return "";
        if (!r.matches("[?][A-Za-z0-9_.,;=&%-]{0,1500}")) return "";
        return r;
    }

    void openLink(Intent i) {
        if (i == null || bridge == null) return;
        String q = linkQuery(i.getStringExtra(FcmService.EXTRA));
        i.removeExtra(FcmService.EXTRA);
        if (q == null) return;
        final String to = bridge.getLocalUrl() + "/" + q;
        bridge.getWebView().post(() -> bridge.getWebView().loadUrl(to));
    }
}
