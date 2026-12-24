# แผ่นรวมภาพตัวอย่างล่าสุด: bash tools/sheet.sh <คอลัมน์>
D=$(ls -td .hyperframes/artifacts/snapshots/*/ | head -1); C=${1:-3}; N=$(ls $D/frame-*.png | wc -l)
for f in $D/frame-*.png; do echo "file '$(cygpath -m "$(realpath "$f")")'"; echo "duration 1"; done > tmp-fly/l.txt
/d/ffmpeg/ffmpeg-9.0.2-essentials_build/bin/ffmpeg -loglevel error -y -f concat -safe 0 -i tmp-fly/l.txt -vf "scale=640:-1,tile=${C}x$(( (N + C - 1) / C ))" -frames:v 1 tmp-fly/sheet.png
