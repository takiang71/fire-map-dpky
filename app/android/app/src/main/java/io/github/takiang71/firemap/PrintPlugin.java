package io.github.takiang71.firemap;

import android.content.Context;
import android.graphics.Color;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * พิมพ์จากแอป (WebView ของ Android ไม่มีหน้าต่างพิมพ์ — window.print() ไม่ทำอะไร)
 * app/src/ap.js ครอบ window.print() → Print.print() และ iframe.contentWindow.print() (พิมพ์แผนที่) → Print.printHtml()
 * ผลคือหน้าต่างพิมพ์ของ Android (เลือกเครื่องพิมพ์ หรือ "บันทึกเป็น PDF")
 */
@CapacitorPlugin(name = "Print")
public class PrintPlugin extends Plugin {
    /* WebView ชั่วคราวของ printHtml ต้องมีชีวิตอยู่จนระบบพิมพ์อ่านเสร็จ */
    private WebView temp;

    /* กระดาษเริ่มต้น A4 (Android ไม่อ่าน @page size ของ CSS · ค่าตั้งต้นของระบบคือ Letter) — ผู้ใช้เปลี่ยนในหน้าต่างพิมพ์ได้
       พื้นหลัง WebView หลักเป็นสีแดงของสแปลช (capacitor.config backgroundColor) → ขอบกระดาษจะเป็นสีแดง: เปลี่ยนเป็นขาวระหว่างพิมพ์ แล้วคืนค่าเมื่อจบงาน */
    private void send(WebView wv, String name, boolean landscape, Runnable done, PluginCall call) {
        PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
        String job = (name == null || name.isEmpty()) ? "FireMapDPKY" : name;
        final PrintDocumentAdapter ad = wv.createPrintDocumentAdapter(job);
        PrintDocumentAdapter wrap = new PrintDocumentAdapter() {
            @Override public void onStart() { ad.onStart(); }
            @Override public void onLayout(PrintAttributes o, PrintAttributes n, CancellationSignal c, LayoutResultCallback cb, Bundle x) { ad.onLayout(o, n, c, cb, x); }
            @Override public void onWrite(PageRange[] p, ParcelFileDescriptor d, CancellationSignal c, WriteResultCallback cb) { ad.onWrite(p, d, c, cb); }
            @Override public void onFinish() { ad.onFinish(); if (done != null) done.run(); }
        };
        PrintAttributes.MediaSize a4 = landscape ? PrintAttributes.MediaSize.ISO_A4.asLandscape() : PrintAttributes.MediaSize.ISO_A4;
        pm.print(job, wrap, new PrintAttributes.Builder().setMediaSize(a4).build());
        call.resolve(new JSObject());
    }

    /** พิมพ์หน้าปัจจุบันของแอป (ใช้ CSS @media print เหมือนเบราว์เซอร์) */
    @PluginMethod
    public void print(PluginCall call) {
        String name = call.getString("name");
        getActivity().runOnUiThread(() -> {
            try {
                WebView wv = getBridge().getWebView();
                wv.setBackgroundColor(Color.WHITE);
                String bg = getBridge().getConfig().getBackgroundColor();
                send(wv, name, false, () -> { try { wv.setBackgroundColor(bg == null ? Color.WHITE : Color.parseColor(bg)); } catch (Exception e) { } }, call);
            } catch (Exception e) { call.reject(e.getMessage()); }
        });
    }

    /** พิมพ์ HTML ที่ส่งมา (ภาพต้องเป็น data: URL — WebView ใหม่อ่าน blob: ของหน้าเดิมไม่ได้) */
    @PluginMethod
    public void printHtml(PluginCall call) {
        String html = call.getString("html"), name = call.getString("name");
        boolean land = Boolean.TRUE.equals(call.getBoolean("landscape", false));
        if (html == null) { call.reject("ไม่มี html"); return; }
        getActivity().runOnUiThread(() -> {
            try {
                WebView wv = new WebView(getActivity());
                temp = wv;
                wv.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView v, String url) {
                        try { send(v, name, land, () -> temp = null, call); } catch (Exception e) { call.reject(e.getMessage()); }
                    }
                });
                wv.loadDataWithBaseURL("https://localhost/", html, "text/html", "UTF-8", null);
            } catch (Exception e) { call.reject(e.getMessage()); }
        });
    }
}
