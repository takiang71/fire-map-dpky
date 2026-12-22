# เสียงร่าง (Microsoft Pattara ที่มากับ Windows) จาก tutorial/say.json -> public/tutorial/voice/*.wav
param([string]$Say="$PSScriptRoot\say.json",[string]$Out="$PSScriptRoot\..\public\tutorial\voice")
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$as=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0]
$syn=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$syn.Voice=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices|?{$_.Language -eq 'th-TH'}|select -First 1
$j=[IO.File]::ReadAllText($Say,[Text.Encoding]::UTF8)|ConvertFrom-Json
foreach($s in $j){
 $x="<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='th-TH'><prosody rate='+4%'>$($s.say)</prosody></speak>"
 $t=$as.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null,@($syn.SynthesizeSsmlToStreamAsync($x)));$t.Wait()
 $st=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($t.Result)
 $f=[IO.File]::Create("$Out\$($s.k).wav");$st.CopyTo($f);$f.Close()}
