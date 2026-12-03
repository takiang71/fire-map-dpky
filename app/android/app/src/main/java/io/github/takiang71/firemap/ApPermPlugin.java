package io.github.takiang71.firemap;

import android.Manifest;

import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

/**
 * ขอสิทธิ์การแจ้งเตือน (Android 13+) ก่อนเริ่มบันทึกเส้นทางขณะจอดับ (แผน docs/android-app-plan.md เฟส 4b)
 * การแจ้งเตือน "กำลังบันทึกเส้นทาง" ของ foreground service (ปลั๊กอิน background-geolocation) ต้องใช้สิทธิ์นี้จึงจะแสดง
 * ใช้ requestPermissions / checkPermissions ที่ Plugin มีให้อยู่แล้ว: ApPerm.requestPermissions({permissions:['notify']})
 */
@CapacitorPlugin(name = "ApPerm", permissions = { @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class ApPermPlugin extends Plugin { }
