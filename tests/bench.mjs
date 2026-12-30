// Windows only. Use a separate WebView2 profile per run and measure the entire app process tree.
import path from 'node:path'
import fs from 'node:fs'
import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright-core'
const [label='release',exe='dist/QingMo.exe',flags='',kind='full']=process.argv.slice(2)
const root=path.resolve('build')
const profile=fs.mkdtempSync(path.join(root,'bench-'))
const file=path.join(root,'bench.md')
const sample=fs.readFileSync(process.env.QINGMO_SAMPLE||'dist/Markdown 格式示例.md','utf8')
const base=fs.readFileSync('tests/sample.md','utf8')
const large=Array.from({length:220},(_,i)=>base.replace('阅读与写作','记录 '+i)).join('\n\n')
const data=[]
async function measure(scenario,content,typing){
  fs.writeFileSync(file,content)
  const start=performance.now()
  const scenarioProfile=path.join(profile,scenario)
  const proc=spawn(path.resolve(exe),[file],{windowsHide:true,env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:scenarioProfile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=0 '+flags}})
  const dialog=id=>execFileSync(path.join(root,'Dialog.exe'),[String(proc.pid),id],{windowsHide:true})
  let browser
  try{
    const pf=path.join(scenarioProfile,'EBWebView','DevToolsActivePort')
    for(let i=0;i<800&&!fs.existsSync(pf);i++)await delay(12)
    for(let i=0;i<160&&!browser;i++){
      try{
        const port=fs.readFileSync(pf,'utf8').split('\n')[0].trim()
        if(port)browser=await chromium.connectOverCDP('http://127.0.0.1:'+port,{timeout:2000})
      }catch{await delay(30)}
    }
    const ctx=browser.contexts()[0]
    const page=ctx.pages()[0]||await ctx.waitForEvent('page',{timeout:10000})
    page.on('pageerror',e=>console.error(e.message))
    await page.waitForFunction(()=>document.activeElement.matches('.cm-content')&&document.querySelector('#name').textContent==='bench.md')
    const startupMs=Math.round(performance.now()-start)
    const snapshot=async(stage,metrics={})=>{
      const heap=await page.evaluate(()=>Math.round(performance.memory.usedJSHeapSize/1048576))
      const measured=JSON.parse(execFileSync('pwsh',['-NoProfile','-File','tests/memory.ps1','-RootId',String(proc.pid)],{encoding:'utf8',windowsHide:true,timeout:30000}))
      const row={scenario,stage,bytes:Buffer.byteLength(content),startupMs,...measured,heap,...metrics}
      data.push(row)
      console.log(JSON.stringify(row))
    }
    await delay(1700)
    await snapshot('open')
    if(typing){
      await page.keyboard.press('Control+End')
      await page.keyboard.press('Enter')
      const times=[]
      for(let i=0;i<40;i++){
        const t=performance.now()
        await page.keyboard.insertText('字')
        await page.evaluate(()=>document.querySelector('#state').textContent)
        times.push(performance.now()-t)
      }
      times.sort((a,b)=>a-b)
      await delay(1000)
      await snapshot('edit',{inputMedianMs:Math.round(times[19]*10)/10,inputP95Ms:Math.round(times[37]*10)/10})
      if(scenario==='large'){
        await page.keyboard.press('Control+/')
        await page.waitForSelector('article h1')
        await delay(1200)
        await snapshot('read')
        await page.keyboard.press('Control+/')
        await delay(1800)
        await snapshot('return')
      }
      await page.keyboard.press('Control+s')
      await page.waitForSelector('#state:empty',{state:'attached'})
    }
    dialog('close')
    for(let i=0;i<120&&proc.exitCode===null;i++)await delay(25)
    if(proc.exitCode!==0)throw Error('Failed to close benchmark instance')
  }finally{
    if(browser)await browser.close()
    if(proc.exitCode===null)proc.kill()
  }
  await delay(650)
}
await measure('empty','',false)
await measure('sample',sample,kind==='full')
if(kind==='full')await measure('large',large,true)
fs.writeFileSync(path.join(root,label+'.json'),JSON.stringify({label,flags,data},null,2))
