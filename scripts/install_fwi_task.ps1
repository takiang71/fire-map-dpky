# ตั้ง Task Scheduler "fire-map FWI" ให้เครื่องนี้ดึงระดับอันตรายไฟป่า FWI/FFMC ของ FDRS กรมอุทยานฯ แล้ว push ขึ้น GitHub (scripts/fwi_local.js)
# ผู้ใช้สั่ง 15 พ.ย. 69 (เดิม TFDRS: 403 challenge) · 2 ธ.ค. 69 เปลี่ยนเป็น FDRS กรมอุทยานฯ ซึ่งก็ไม่ตอบเครื่องของ GitHub → ดึงจากเครื่องผู้ดูแล
# ต่างจาก Task Scheduler ของ sync เดิม (ลบแล้ว 30 ต.ค. 69): งานนี้ทำในโคลนแยก .fwi-local\repo (ignore ไว้)
#   ไม่แตะไฟล์งาน และ commit เฉพาะ data/dfr จึงไม่ชนกับ sync บน Actions · ใช้ Chrome ของเครื่องถอดภาพ KMZ
# รอบ: 07:40 08:30 10:00 13:00 18:00 น. (ต้นทางออก ~07:20 น., ไม่มีรอบใหม่ = จบในไม่กี่วินาที)
#   เครื่องปิดตอนถึงเวลา = รันทันทีที่เปิดเครื่อง (StartWhenAvailable) · ต้องล็อกอินอยู่ (ใช้ credential ของ Git Credential Manager)
#   รันแบบไม่มีหน้าต่าง: conhost.exe --headless node.exe … (19 พ.ย. 69 — เดิมหน้าต่างดำค้าง 1–2 นาทีเมื่อต้นทางช้า
#   ถูกปิดกลางทาง ผลงาน 0xC000013A = -1073741510 ทุกรอบ จน FWI ไม่อัปเดต; ดูผลได้ใน .fwi-local\fwi_local.log)
# ใช้: powershell -ExecutionPolicy Bypass -File scripts\install_fwi_task.ps1        ลบ: ... -Remove
# ไฟล์นี้ต้องบันทึกแบบ UTF-8 มี BOM (Windows PowerShell 5.1 อ่านไฟล์ไม่มี BOM เป็น ANSI → ภาษาไทยเพี้ยน)
param([switch]$Remove)
$name = 'fire-map FWI'
if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false; "ลบงาน $name แล้ว"; return }
$node = (Get-Command node).Source
$root = Split-Path $PSScriptRoot -Parent
$script = Join-Path $PSScriptRoot 'fwi_local.js'
$conhost = Join-Path $env:WINDIR 'System32\conhost.exe'
$act = New-ScheduledTaskAction -Execute $conhost -Argument "--headless `"$node`" `"$script`"" -WorkingDirectory $root
$tr = @('07:40', '08:30', '10:00', '13:00', '18:00') | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ }
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew
$pr = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $act -Trigger $tr -Settings $set -Principal $pr -Description 'ดึงระดับอันตรายไฟป่า FWI/FFMC จาก FDRS กรมอุทยานฯ แล้ว push ขึ้น GitHub (fire-map-dpky) — scripts/fwi_local.js' -Force | Out-Null
"ตั้งงาน '$name' แล้ว: 07:40 08:30 10:00 13:00 18:00 น. · บันทึก $root\.fwi-local\fwi_local.log"
