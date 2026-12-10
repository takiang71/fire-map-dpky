import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--window-size=1920,1080','--hide-scrollbars','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage();await p.setViewport({width:1920,height:1080});
await p.goto('https://takiang71.github.io/fire-map-dpky/',{waitUntil:'networkidle2',timeout:90000});await new Promise(r=>setTimeout(r,6000));
const js=process.argv[2];
for(const step of js.split(';;')){const r=await p.evaluate(s=>{try{return Promise.resolve(eval(s)).then(v=>JSON.stringify(v)?.slice(0,3000))}catch(e){return 'ERR '+e.message}},step);console.log('>',step.slice(0,60),'\n',r);await new Promise(r=>setTimeout(r,1500));}
if(process.argv[3])await p.screenshot({path:process.argv[3]});
await b.close();
