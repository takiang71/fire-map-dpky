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
- ฉาก 2–3 ใช้จุดความร้อนจริงช่วงไฟใหญ่ ก.พ. 2563 (การ์ดสถิติ → ปีงบ 2563 → ก.พ. → ย้อนดูการลาม) และมีป้ายวันที่บนจอ · ฉาก 5 (LINE/Telegram) เป็นภาพจำลองที่วาดใน `src/Phone.jsx` และมีป้าย "ภาพจำลอง"
- ใส่เสียงบรรยายภายหลัง: วางไฟล์ `public/voice/N1.mp3` … `N8.mp3` แล้วเพิ่ม `<Audio>` ในแต่ละฉากของ `src/Highlight.jsx` (ช่วงเวลาฉากอยู่ในตัวแปร `SC`)
- สัญญาอนุญาต Remotion: ใช้ฟรีสำหรับบุคคลและองค์กรขนาดเล็ก/ไม่แสวงกำไร ตรวจเงื่อนไขที่ remotion.dev/license ก่อนใช้ในนามหน่วยงาน
