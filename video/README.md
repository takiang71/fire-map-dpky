# วิดีโอไฮไลต์ FireMapDPKY

วิดีโอนำเสนอภาพรวมระบบ ยาวประมาณ 2 นาที แนวนอน 16:9 สำหรับผู้บริหาร หน่วยงานอื่น และประชาชน ทำด้วย [Remotion](https://www.remotion.dev/) (React) ภาพในวิดีโออัดจากเว็บจริง

- บท: [script.md](script.md) · บทบรรยายสำหรับเสียงสังเคราะห์: [narration.txt](narration.txt)
- โลโก้หน่วยงาน (ผู้ใช้ส่งให้): `public/logo/`

## ขั้นตอน

```powershell
cd video
npm install
node record/record.mjs          # อัดภาพจากเว็บจริงทุกฉาก → public/clips/R*.mp4 (ไม่เก็บใน git)
node record/meta.mjs            # เขียนความยาวคลิปลง src/clips.json
npm run studio                  # เปิด Remotion Studio ดู/แก้
npm run render                  # → out/firemap-highlight.mp4
```

- อัดเฉพาะบางฉาก: `node record/record.mjs R3 R4` · ดูภาพตัวอย่างจากคลิป: `node record/peek.mjs R3 4`
- การอัดใช้ Chrome headless ถ่ายทีละเฟรม (ฉากที่เลื่อนกล้องถ่ายทีละเฟรมรอแผนที่วาดเสร็จ จึงลื่น ส่วนฉากที่กดปุ่มถ่ายตามเวลาจริงประมาณ 6–7 ภาพ/วิ) แล้วเข้ารหัสด้วย ffmpeg ที่มากับ Remotion
- ฉาก 1 (ผืนป่า) ใช้จุดความร้อนจริงช่วงไฟใหญ่ ก.พ. 2563 (การ์ดสถิติ → ปีงบ 2563 → ก.พ. → ย้อนดูการลาม) มีป้ายบนจอ · ฉาก 2 ใช้สวิตช์จุดความร้อนตัวอย่างของแอป (สุ่มตำแหน่งทุกครั้ง) มีป้าย "จุดความร้อนจำลอง" · ฉาก 6 (Telegram) เป็นภาพจำลองที่วาดใน `src/Phone.jsx` มีป้าย "ภาพจำลอง"
- เสียงบรรยาย: ไฟล์เดียว `public/voice/all.mp3` อัดจาก `narration-all.txt` (อัดรวดเดียวให้โทนเสียงเท่ากัน) · **อัดใหม่:** สำเนา `public/voice/` + `src/voice.json` ชุดเดิมไว้ในโฟลเดอร์หนึ่ง → `node record/split-all.mjs <ไฟล์ใหม่> <โฟลเดอร์ชุดเดิม>` (เทียบเนื้อเสียง ตัดเข้าฉาก หาเวลาคำสำคัญ → `src/voice.json`) → `node record/cues.mjs` ดูตารางเวลาคำเทียบภาพทุกฉาก · ภาพผูกกับคำผ่าน `Q(ท่อน, คำ)` ใน `src/Highlight.jsx` จึงขยับตามเสียงเอง · ถ้าเปลี่ยนบทต้องแก้ `cue` ด้วย · ฉากเปิดยาวตามคลิป R1 (เสียง N1 ยาวขึ้นต้องอัด R1 ใหม่)
- สัญญาอนุญาต Remotion: ใช้ฟรีสำหรับบุคคลและองค์กรขนาดเล็ก/ไม่แสวงกำไร ตรวจเงื่อนไขที่ remotion.dev/license ก่อนใช้ในนามหน่วยงาน

## ให้การซูมลื่น (22 ธ.ค. 69)

- ช่วงที่เว็บซูมแผนที่เองให้ถ่ายด้วย `F.vt(ms, ความเร็ว)` (หยุดเวลาในหน้าแล้วเดินทีละเฟรม) — `F.live` ถ่ายได้จริงราว 5 ภาพ/วินาที เหมาะกับภาพนิ่งเท่านั้น
- กล้องที่สั่งเองใช้ `F.cam` + `zoomCam` + `soft` · ช่วงกล้องเคลื่อนต้องเล่นความเร็ว 1 (ยืด/หด = เฟรมซ้ำ/ข้าม) ให้อัดยาวพอดีแทน
- วัดซ้ำ: `node record/smooth.mjs out/<ไฟล์>.mp4 0.5-11 30-33` · หาช่วงเงียบในเสียง: `node record/gaps.mjs <ไฟล์>`
- สแกนหาช่วงสะดุดทั้งไฟล์: `node record/stutter.mjs out/<ไฟล์>.mp4` (ช่วงเลื่อนช้าๆ อาจถูกเตือนเกิน ให้ดูรายเฟรมด้วย `V=1 node record/smooth.mjs`)
- `open()` ปิดชั้นจุดความร้อนสดให้เองบนจอเดสก์ท็อป (ส่ง `hot: true` ถ้าต้องการให้แสดง)

## ร่างที่ 15 (24 ธ.ค. 69)

- อัด R2 R5 R7a R8 ใหม่ให้ตรงหน้าเว็บปัจจุบัน (ชื่อเว็บใหม่) · R7b (มือถือ ฉาก 9) คัดลอกจาก `public/tutorial/clips-fz/walk.mp4` แล้วตัดด้วย `EDL.R7b` ใน `src/Highlight.jsx` — อัดคลิป walk ใหม่ต้องตรวจเวลาตัดซ้ำ
- อัด R2 ใหม่ต้องวัด `R2END` (วินาทีที่แผงถึง 29 ก.พ.) ใหม่ · R7a ซ่อนการ์ดสถานะระบบ (`#ds-hl`)
- ร่างที่ 16: เสียง N1 ใหม่ (ชื่อเว็บใหม่) · ฉากเปิดยาวตามคลิป R1 (13.5 วิ) — เสียง N1 ยาวกว่านี้ให้เพิ่มจำนวนเฟรมของ R1
- ร่างที่ 17: เสียง N3 ใหม่ (ไม่มี "ทุก 5 นาที")
- ร่างที่ 18: ป้ายชื่อพื้นที่อนุรักษ์ 5 แห่ง + เส้นโยงในฉากผืนป่า (`src/areas.json`) — ย้ายป้ายหรือเปลี่ยนมุมกล้อง R2 แล้วรัน `node record/areas.mjs` ตรวจว่าไม่ทับแนวเขต · บทรวมอัดรวดเดียว `node record/narration-all.mjs`
- ร่างที่ 19: เสียงใหม่ทั้งเรื่องไฟล์เดียว จับจังหวะทุกฉากใหม่ตามคำ
- ร่างที่ 20: เครดิตผู้พัฒนามุมขวาล่างของหน้าสุดท้าย (21 px ผู้ใช้เลือกขนาด/ตำแหน่ง)
- ร่างที่ 21 (26 ธ.ค. 69): ฉากใหม่ 10 ติดต่อศูนย์สั่งการ (เสียง N12 · `record/desk.mjs` อัดมือถือ R10f แล้วจอศูนย์ R10c ให้เวลาตรงเสียง เซิร์ฟเวอร์แชทจำลอง) · อัดคลิปหน้าเว็บใหม่ทั้งหมดยกเว้น R1 · เสียงใหม่ทั้งเรื่อง · เปลี่ยนเสียง N12 = อัด desk.mjs f แล้ว c ใหม่ · ลูกโลกในฉาก 3 มืดเพราะอัดกลางคืน (อัด R3b ใหม่ตอนกลางวันได้)
- ร่างที่ 22 (26 ธ.ค. 69): ฉากใหม่ 11 ติดตามทีม (`record/team.mjs f` มือถือ R11f · `c` จอศูนย์ R11c เซิร์ฟเวอร์จำลอง 3 ทีม) **เสียง N13 ยังเป็นเสียงสังเคราะห์ชั่วคราว** (`public/voice/N13-draft.wav` · ใส่เสียงจริงท่อนเดียวด้วย `record/add-voice.mjs` แล้วอัด team.mjs f/c ใหม่) · ฉาก 2 คลิกจุดแล้วเห็นแนวควัน (ตั้งแบบจำลอง 1 ชม. ลม 8 กม./ชม. ให้ควันสั้น เป็นตัวอย่าง) · ลูกโลกฉาก 3 อัดด้วยนาฬิกาจำลอง 11:30 · แดชบอร์ดฉาก 9 แก้คำว่า "ใหม่" ใหญ่เกิน (แก้ที่เว็บ)
- ร่างที่ 23 (26 ธ.ค. 69): เสียงจริงใหม่ทั้งเรื่องรวม N13 (เลิกใช้เสียงร่าง) · อัด team.mjs f/c ใหม่ให้ตรงเสียง
- ร่างที่ 24 (27 ธ.ค. 69): แดชบอร์ดเลย์เอาต์ใหม่ในฉาก 9 (อัด R7a ใหม่) · ตัวเลขเวลาแจ้งเตือนฉาก 8 เป็น 168 รอบ ค่ากลาง 40 นาที
- ร่างที่ 25 (27 ธ.ค. 69): ฉาก 8 เพิ่มค่ากลางแยกกลางวัน 34 · กลางคืน 46 นาที
- แก้เฉพาะบางฉาก ไม่ต้องเรนเดอร์ทั้งเรื่อง: `node record/patch.mjs`

## การ์ตูนแนะนำเว็บ (22 ธ.ค. 69)

อนิเมชัน 100 วินาที 9 ฉาก (เสียงพากย์จากผู้ใช้ 17 ท่อนใน `public/cartoon/`) ตัวเอก "ภูผา" ช้างน้อย — วาดด้วย SVG ในโค้ดทั้งหมด ไม่ใช้คลิปจากเว็บ (composition `Cartoon`)

```powershell
cd video
powershell -ExecutionPolicy Bypass -File cartoon/voice.ps1   # เสียงร่าง (Microsoft Pattara) → public/cartoon/C?-?.wav
node cartoon/mix.mjs            # รวมเสียงพูด+ดนตรี+เสียงประกอบ และเขียนเวลาฉาก src/cartoon-time.json
npm run cartoon                 # → out/firemap-cartoon.mp4
```

- บท: `cartoon/script.json` (`t` = ข้อความในกล่องคำพูด, `|` = ขึ้นบรรทัด · `say` = คำอ่าน) · แก้แล้วรันใหม่ทั้ง 3 ขั้น
- บทสำหรับอัดเสียง: `cartoon/narration.txt` (สร้างด้วย `node cartoon/narration.mjs`)
- เปลี่ยนเป็นเสียงพากย์จริง: วาง `public/cartoon/C1-1.mp3` … `C9-2.mp3` (ชื่อฉาก-ท่อน) แล้วรัน 2 ขั้นท้าย เวลาฉากและปากขยับตามเสียงใหม่เอง
- ใน script.json: `keep` = ใช้แค่กี่วลีแรกของไฟล์เสียง · `cue` = เวลาเริ่มคำที่วัดเอง (อัดท่อนนั้นใหม่ให้ลบ/วัดใหม่) · `t2`+`t2at` = กล่องคำพูดที่ 2 ขึ้นที่วลีลำดับนั้น · ห้ามใช้คำว่า "ดึงข้อมูลใหม่ทุก 5 นาที" (ผู้ใช้สั่ง — คนดูเข้าใจผิดว่าดึงจากดาวเทียมทุก 5 นาที)
- ฉาก 9 มีเครดิตผู้พัฒนา 21 px ห่างขอบล่าง 22 ขอบขวา 40 (ผู้ใช้กำหนด) · แก้เฉพาะบางฉาก: `COMP=Cartoon CRF=20 node record/patch.mjs <เดิม> <ใหม่> <เฟรมเริ่ม> <เฟรมจบ> 0`
- ตัวละคร `src/toons.jsx` · ฉาก `src/Cartoon.jsx` · แนวเขตบนแผนที่ `node cartoon/map.mjs` (จากบล็อก `geo`) · ดูภาพตัวอย่าง `node cartoon/peek.mjs <mp4> <out.jpg> 3,10,20`
- ดนตรี/เสียงประกอบสังเคราะห์ใน `mix.mjs` ไม่มีเพลงของผู้อื่น · รุ่นไม่มีเสียงพูดใช้ `mix-music.wav`
- ฉาก 8 ใช้จำนวนจริงจากหน้าสถิติย้อนหลัง (ปีงบ 2561–2569, SNPP, ไม่รวมดงใหญ่) — แก้ที่ `FY` ใน `src/Cartoon.jsx` เมื่อครบปีงบใหม่ · ฉาก 4–6 เป็นภาพสมมติ มีป้ายบอก

## ไฟกองเดียว — อนิเมชันแนะนำเว็บด้วย HyperFrames (24 ธ.ค. 69)

57 วินาที มีเสียงบรรยายจริง อยู่ใน `hyper/` (รายละเอียดฉาก สี ที่มาตัวเลข: `hyper/SPEC.md`) ไม่ใช้ Remotion

```powershell
cd video/hyper
node tools/shoot.mjs    # ถ่ายเว็บจริง → assets/home|detail|mobile.jpg, fly.mp4, tools/shot.json (~2 นาที, ตั้ง FFMPEG= ที่อยู่ ffmpeg.exe ถ้าไม่อยู่ใน PATH)
node tools/art.mjs      # ภาพกระดาษตัด → assets/f-*.svg, top.svg
node tools/voice.mjs    # วางเสียงอัดตามจังหวะ (tools/time.json "voice") → assets/voice.wav, tools/spoken.json · ต้องใช้ ffmpeg ตัวเต็ม
node tools/music.mjs    # ดนตรี+เสียงประกอบ หรี่ขณะพูด (เวลาอยู่ใน tools/time.json, เครื่องดนตรีจาก cartoon/mix.mjs)
node tools/build.mjs    # src/*.html → index.html, compositions/ (แก้ที่ src/ เท่านั้น)
npx hyperframes check; npx hyperframes render --output ../out/firemap-onefire-voice.mp4
node tools/verify.mjs ../out/firemap-onefire-voice.mp4   # เสียงพูดตรงเวลา + ดังกว่าดนตรีกี่ dB
```

- อัดเสียงใหม่: วางทับ `assets/voice-src.mp3` → `tools/voice.ps1`, `tools/voice-phrases.ps1` (เสียงร่างไว้เทียบ) → `node tools/voice-cut.mjs assets/voice-src.mp3` ได้เวลาแต่ละวลี → ปรับ `time.json` และเวลาใน `src/`
- ไม่ส่งข้อมูลการใช้งานให้ HyperFrames: ตั้ง `HYPERFRAMES_NO_TELEMETRY=1` ก่อนรัน
- ถ่ายเว็บใหม่แล้วตำแหน่งจุดเปลี่ยนได้ → ตรวจพิกัด 670.6,311 ใน `sky.html`/`web.html` และแถบไฮไลต์ใน `point.html`

## วิดีโอสอนการใช้งานเว็บ (22 ธ.ค. 69)

บทนำ + 12 บท อัดจากเว็บจริง มีคำบรรยายไทยและเสียงร่าง (compositions `Tut00` … `Tut12`)

```powershell
cd video
node tutorial/voice.mjs         # เสียงร่าง (Microsoft Pattara) + src/tut-voice.json + tutorial/narration.txt
node tutorial/record.mjs home card detail map layers fire ba stat tools backup print mobile dash know manual
node tutorial/render.mjs        # ทุกบท → out/tutorial/*.mp4 → รวมเป็น out/firemap-tutorial.mp4 + .srt + -chapters.txt
```

- บท/คำบรรยาย: `tutorial/script.mjs` (`t` = คำบรรยาย, `|` = เปลี่ยนบรรทัด · `say` = คำอ่าน)
- **เปลี่ยนเป็นเสียงพากย์จริง (ไฟล์เดียว):** `tutorial/narration.txt` มีแต่คำพูดต่อเนื่อง → คัดลอกทั้งไฟล์ไปแปลงเสียงครั้งเดียว → `node tutorial/split.mjs <ไฟล์เสียง>` (ตัดเข้าฉากให้เอง) → `node tutorial/voice.mjs --keep` → `node tutorial/render.mjs` · ไม่ต้องอัดภาพใหม่ แต่ละท่อนยาวตามเสียงเอง
  - แบ่งอัดหลายไฟล์ได้ที่บรรทัดว่าง: ใส่เรียงกัน `split.mjs ส่วน1.wav ส่วน2.wav` หรือทีละไฟล์พร้อมบอกบท `split.mjs ไฟล์.wav --ch 1-6` · ห้ามแก้/ข้าม/สลับบรรทัด
  - split.mjs เทียบเนื้อเสียง (MFCC + DTW, `dtw.mjs`) กับเสียงร่าง .wav ของแต่ละท่อน จึงไม่ขึ้นกับการเว้นจังหวะ · เสียงผิดบท/ผิดวิดีโอ = หยุด ไม่เขียนไฟล์ · ผลเป็น `<รหัส>.cut.wav` · อยากแก้ท่อนเดียววาง `<รหัส>.mp3` (ใช้ก่อน) · รหัสท่อนดูใน script.mjs
- แก้บทเดียว: `node tutorial/record.mjs fire` → `node tutorial/render.mjs 06` (รวมไฟล์ให้ใหม่) · รวมอย่างเดียว `--join`
- ดูภาพตัวอย่างคลิปที่อัด: `node tutorial/peek.mjs <คลิป>` → `tutorial/shots/pk-*.jpg`
- แก้หน้าเว็บแล้วแต่ยังไม่ขึ้นเว็บจริง: อัดจากเครื่องด้วย `SITE=http://localhost:8002/` (หลัง `node scripts/build_site.js` + `node scripts/serve.js 8002 _site`)
- ฉากสำรองข้อมูล (31 ธ.ค. 69: j5–j7 ท้ายบท 8 ของวิดีโอเว็บ · g8–g10 ท้ายบท 6 ของวิดีโอภาคสนาม · R13 ในวิดีโอนำเสนอ) ใช้ชั้นตัวอย่าง + Google Drive จำลองจาก `record/bup-sim.mjs` ร่วมกัน ไม่มีคำขอไปหา Google
- จุดความร้อนในวิดีโอมาจากสวิตช์จุดตัวอย่างของแอป มีป้าย "จุดความร้อนจำลอง" · ข้อความ Telegram มีป้าย "ภาพจำลอง"

## วิดีโอสอนโหมดภาคสนาม (23 ธ.ค. 69)

บทนำ + 12 บท จอมือถืออยู่ขวา ภาพขยายส่วนที่กำลังพูดถึงอยู่ซ้าย (compositions `Fz00` … `Fz12`) ใช้สคริปต์ชุดเดียวกับวิดีโอสอนการใช้งานเว็บ เติม `--fz` — ไฟล์เสียง คลิป เวลา และผลลัพธ์แยกกันทั้งหมด (`tutorial/set.mjs`) ไม่ทับชุดเดิม

```powershell
cd video
node tutorial/voice.mjs --fz    # เสียงร่าง + src/fz-voice.json + tutorial/narration-fz.txt
node tutorial/record-fz.mjs enter main prep spot walk draw backup tools photo report layers weather --fz
node tutorial/render.mjs --fz   # → out/field-mode/*.mp4 → out/firemap-field-mode.mp4 + .srt + -chapters.txt
node tutorial/verify.mjs --fz   # ตรวจเสียง คำบรรยาย การถอดรหัส
node tutorial/split.mjs <ไฟล์> --only c4,f7 --fz   # อัดเสียงแก้เฉพาะบางท่อน (รหัสท่อนใน script-fz.mjs)
node tutorial/web.mjs           # ฉบับ 720p ในหน้าคู่มือ (manual/video/) + รายการบท · ~9 นาที
```

- บท/คำบรรยาย: `tutorial/script-fz.mjs` · แก้บทเดียว: `node tutorial/record-fz.mjs walk --fz` → `node tutorial/render.mjs 05 --fz`
- เสียงพากย์จริงไฟล์เดียว: บท `tutorial/narration-fz.txt` → `node tutorial/split.mjs <ไฟล์เสียง> --fz` → `node tutorial/voice.mjs --keep --fz` → `node tutorial/render.mjs --fz`
- ของจำลองอยู่ใน `tutorial/fz-sim.mjs`: GPS เข็มทิศ/ความเอียง ภาพจากกล้อง และนาฬิกา (คลิปกลางวันเลื่อนเป็นราว 14:20 น.) ทุกบทมีป้ายบอก · ระหว่างอัดกันคำขอส่งข้อมูล (ที่ไม่ใช่ GET) และหน้าต่างใหม่ไว้ทั้งหมด จึงไม่มีรายงานเข้าระบบจริง — log ของแต่ละคลิปบอกรายการที่ถูกกัน ต้องเป็น `[]`
- `look()` ใน `record-fz.mjs` = วงกรอบบนจอ + กรอบภาพขยาย (เก็บใน `src/fz-marks/`) · คลิป `draw` ใช้ `__ckLG` แบบเดียวกับ `scripts/manual_shots_gen.js` เปิดปุ่มที่ต้องเข้าสู่ระบบ ไม่ได้ล็อกอินจริง
