package io.github.takiang71.firemap;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        /* ปลั๊กอินที่เขียนเองในแอป (ไม่ได้มาจาก npm) ต้องลงทะเบียนก่อน super.onCreate */
        registerPlugin(PrintPlugin.class);
        registerPlugin(ApPermPlugin.class);
        registerPlugin(OtaPlugin.class);
        /* เฟส 5 OTA: เลือกบันเดิลข้อมูล (หรือย้อนกลับ) ก่อน WebView โหลดหน้าแรก แล้วให้เซิร์ฟเวอร์ในเครื่องอ่านไฟล์ผ่าน Ota */
        Ota.boot(getApplicationContext());
        bridgeBuilder.setRouteProcessor(new Ota());
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
