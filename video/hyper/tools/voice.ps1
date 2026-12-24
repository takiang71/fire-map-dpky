# เสียงร่าง (Microsoft Pattara) จาก hyper/narration.txt ทีละย่อหน้า -> hyper/voice-draft/V1..V7.wav (ใช้วัดความยาว + เทียบเนื้อเสียงตอนตัดไฟล์อัดจริง)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$as=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0]
$syn=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$syn.Voice=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices|?{$_.Language -eq 'th-TH'}|select -First 1
$d="$PSScriptRoot\..\voice-draft";[void][IO.Directory]::CreateDirectory($d);$i=0
foreach($p in ([IO.File]::ReadAllText("$PSScriptRoot\..\narration.txt",[Text.Encoding]::UTF8) -split "(\r?\n){2,}")){$p=$p.Trim();if(!$p){continue};$i++
 $x="<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='th-TH'>$p</speak>"
 $t=$as.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null,@($syn.SynthesizeSsmlToStreamAsync($x)));$t.Wait()
 $st=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($t.Result)
 $f=[IO.File]::Create("$d\V$i.wav");$st.CopyTo($f);$f.Close();"V$i"}
