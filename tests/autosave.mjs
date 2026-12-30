import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const root=fs.mkdtempSync(path.resolve('build/autosave-'))
const drafts=path.join(root,'drafts')
const file=path.join(root,'青松岭 日记.md')
const copy=path.join(root,'保留副本.md')
const final=path.join(root,'正式文档.md')
const read=f=>fs.readFileSync(f,'utf8')
const framework=path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319')
execFileSync(path.join(framework,'csc.exe'),['/nologo','/codepage:65001','/out:build/Dialog.exe',
  ...['UIAutomationClient','UIAutomationTypes','WindowsBase'].map(n=>'/r:'+path.join(framework,'WPF',n+'.dll')),
  path.resolve('tests/Dialog.cs')],{windowsHide:true})

async function session(args,run){
  const profile=fs.mkdtempSync(path.join(root,'profile-'))
  const proc=spawn(path.resolve('dist/QingMo.exe'),args,{windowsHide:true,env:{...process.env,
    QINGMO_DRAFT_FOLDER:drafts,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=0'}})
  const dialog=(...args)=>execFileSync(path.resolve('build/Dialog.exe'),[String(proc.pid),...args],{windowsHide:true,timeout:12000})
  let browser
  const errors=[]
  try{
    const pf=path.join(profile,'EBWebView/DevToolsActivePort')
    for(let i=0;i<120&&!browser;i++){
      try{browser=await chromium.connectOverCDP('http://127.0.0.1:'+read(pf).split('\n')[0].trim(),{timeout:1500})}
      catch{await delay(100)}
    }
    const ctx=browser.contexts()[0]
    const page=ctx.pages()[0]||await ctx.waitForEvent('page',{timeout:10000})
    page.setDefaultTimeout(10000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.waitForSelector('#name:not(:empty)')
    const name=s=>page.waitForFunction(s=>document.querySelector('#name').textContent===s&&!document.querySelector('#workspace').inert,s)
    const state=s=>page.waitForFunction(s=>document.querySelector('#state').textContent.includes(s),s)
    const key=k=>page.keyboard.press(k)
    const type=async t=>{await page.locator('.cm-content').focus();await key('Control+End');await page.keyboard.insertText(t)}
    const click=act=>page.locator('[data-act="'+act+'"]:visible').first().click()
    const crash=await run({dialog,page,name,state,key,type,click})
    if(crash)proc.kill()
    else dialog('close')
    for(let i=0;i<80&&proc.exitCode===null&&proc.signalCode===null;i++)await delay(100)
    if(!crash)assert.equal(proc.exitCode,0)
    assert.deepEqual(errors,[])
  }finally{
    if(browser)await browser.close().catch(()=>{})
    if(proc.exitCode===null&&!proc.killed)proc.kill()
  }
}

const before='\uFEFF# 青松岭\r\n'
fs.writeFileSync(file,before)
await session([file],async({type,state,key,name})=>{
  await type('早')
  await delay(1700)
  await type('安')
  await delay(1650)
  assert.equal(read(file),before)
  await state('已自动保存')
  assert.equal(read(file),before+'早安')
  await type('！')
  await key('Control+n')
  await name('未命名')
  assert.equal(read(file),before+'早安！')
  await type('首次草稿')
})
const first=path.join(drafts,fs.readdirSync(drafts)[0])
assert.equal(read(first),'首次草稿')
console.log('Debounce, encoding, immediate switch and close OK')
await session([],async({type,state,page})=>{
  await state('草稿已保存')
  assert.match(await page.locator('.cm-content').innerText(),/首次草稿/)
  await type('，异常退出前')
  await state('草稿已保存')
  assert.equal(read(first),'首次草稿，异常退出前')
  return true
})
await session([],async({type,key,dialog,page,state,name,click})=>{
  await state('草稿已保存')
  assert.match(await page.locator('.cm-content').innerText(),/异常退出前/)
  await key('Control+n')
  await page.waitForSelector('#state:empty',{state:'attached'})
  await type('另一份草稿')
  await click('file');await click('recover')
  dialog('open',first)
  await state('草稿已保存')
  assert.match(await page.locator('.cm-content').innerText(),/异常退出前/)
  await key('Control+s')
  dialog('open',final)
  await name(path.basename(final))
  assert.equal(read(final),'首次草稿，异常退出前')
  assert.equal(fs.existsSync(first),false)
  assert.equal(fs.readdirSync(drafts).length,1)
  await type('，直接关闭')
})
assert.equal(read(final),'首次草稿，异常退出前，直接关闭')
console.log('Crash recovery, manual draft picker, promotion and named close OK')
await session([file],async({type,state,key,dialog,name,page})=>{
  await type('本地修改')
  fs.writeFileSync(file,'外部编辑')
  await state('自动保存已暂停')
  assert.equal(read(file),'外部编辑')
  dialog('close')
  dialog('7')
  await page.waitForFunction(()=>!document.querySelector('#workspace').inert)
  assert.equal(read(file),'外部编辑')
  await key('Control+Shift+s')
  dialog('open',copy)
  await name(path.basename(copy))
  assert.equal(read(copy),before+'早安！本地修改')
})
assert.equal(read(file),'外部编辑')
console.log('External change, decline overwrite and save a copy OK')
