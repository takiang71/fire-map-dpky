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
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
