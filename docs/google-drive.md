# ตั้งค่า Google Drive สำหรับปุ่ม "สำรองขึ้น Google Drive"

**ตั้งแล้ว 30 ธ.ค. 2569** (โปรเจกต์ `firemap-dpky`) — เก็บไว้ใช้เมื่อต้องตั้งใหม่

ผู้ดูแลทำครั้งเดียว ฟรี · ยังไม่ทำ = ปุ่ม Google Drive ไม่แสดง ส่วน "สำรองเป็นไฟล์" ใช้ได้ตามปกติ
ชื่อเมนูของ Google อาจต่างจากนี้เล็กน้อย (Google ปรับหน้าเป็นระยะ)

1. เปิด https://console.cloud.google.com เลือกโปรเจกต์ที่มุมบน — ใช้ `firemap-dpky` ที่มีอยู่แล้ว (โปรเจกต์เดียวกับแจ้งเตือนแอป Android) หรือสร้างใหม่ก็ได้
2. **APIs & Services → Library** ค้นหา **Google Drive API** → **Enable**
3. **Google Auth Platform → Branding** (เดิมชื่อ OAuth consent screen)
   - App name: `FireMapDPKY` · User support email: อีเมลของคุณ
   - Home page: `https://takiang71.github.io/fire-map-dpky/`
   - Privacy policy: `https://takiang71.github.io/fire-map-dpky/privacy/`
   - Authorized domains: กด **Add domain** ใส่ `takiang71.github.io` (ไม่ใช่ช่อง Terms of service — ช่องนั้นเว้นว่าง) · Developer contact: อีเมลของคุณ
   - ไม่ต้องใส่โลโก้ (ใส่แล้ว Google ขอตรวจยืนยันแอป)
4. **Audience**: เลือก **External** แล้วกด **Publish app** (สถานะ In production)
   - ถ้าค้างที่ Testing จะใช้ได้เฉพาะอีเมลที่ใส่ในรายชื่อผู้ทดสอบ (ไม่เกิน 100 คน)
5. **Data Access → Add or remove scopes** ติ๊ก `.../auth/drive.file` อันเดียว (คำอธิบาย: เฉพาะไฟล์ที่ใช้กับแอปนี้) → Save
   - อย่าเลือก `.../auth/drive` เพราะเห็นไฟล์ทั้งหมดของผู้ใช้ และต้องผ่านการตรวจความปลอดภัยของ Google
6. **Clients → Create client → Web application**
   - Authorized JavaScript origins: `https://takiang71.github.io` และ `http://localhost:8000` (สำหรับทดสอบ)
   - Authorized redirect URIs: เว้นว่าง
7. คัดลอก **Client ID** (ลงท้าย `.apps.googleusercontent.com`) ใส่ใน `const BUP_CID=''` ของบล็อก `lz-bup` ใน `index.html` แล้ว commit

**Client ID เปิดเผยได้** ใช้ได้เฉพาะโดเมนในข้อ 6 · **Client secret ไม่ต้องใช้** อย่าส่งให้ใครและอย่าใส่ใน repo

## หลังตั้งค่า: ลองจริงหนึ่งรอบ

สำรองขึ้น Drive → เห็นไฟล์ในโฟลเดอร์ FireMapDPKY → เปิดเว็บในอีกเครื่องด้วยบัญชี Google เดียวกัน → ดูไฟล์สำรองใน Drive → กู้คืน

- หน้าขออนุญาตอาจยังไม่แสดงชื่อและโลโก้แอป จนกว่าจะผ่านการยืนยันแบรนด์ของ Google (Branding → Verify)
- ขึ้น `origin_mismatch` = ข้อ 6 ใส่โดเมนผิด (ต้องไม่มี `/` หรือ path ต่อท้าย) · แก้แล้วรอสักครู่จึงมีผล
- ขึ้นว่ายังไม่ได้เปิด Google Drive API = ทำข้อ 2

## แอป Android: เพิ่ม Client ID อีกตัว

โปรเจกต์เดิม → **Clients → Create client → Android**

- Name: `FireMapDPKY Android`
- Package name: `io.github.takiang71.firemap`
- SHA-1: `5B:6A:1F:B5:76:AF:95:56:09:AB:BF:B0:7C:5E:B6:DE:0F:1E:6F:4B` (ใบรับรองของ APK ที่แจก ดูได้ด้วย `apksigner verify --print-certs`)

ไม่ต้องคัดลอก Client ID มาใส่ในโค้ด Google จับคู่จากชื่อแพ็กเกจกับ SHA-1 เอง · ต้องอยู่โปรเจกต์เดียวกับ Client ID ของเว็บ แอปกับเว็บจึงเห็นไฟล์สำรองชุดเดียวกัน
แอปขึ้น "ยังไม่ได้ลงทะเบียนกับ Google" = ข้อนี้ยังไม่ได้ทำ หรือ SHA-1/แพ็กเกจไม่ตรง
