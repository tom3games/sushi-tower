// 韓国語の通し検査（2026-12-02）: VPORT=番号 node verify-ko.mjs
import './mute-auto.mjs'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: process.env.VPORT || '6910' } })
const PORT = process.env.VPORT || '6910'
await new Promise(r => setTimeout(r, 1500))
let ok = 0, ng = 0
const chk = (c, m) => { if (c) ok++; else { ng++; console.log('NG', m) } }
const JP = /[぀-ヿ一-鿿「」、-〿]/
async function open(B, o = {}, q = '') {
  const b = await B.launch()
  const ctx = await b.newContext({ locale: o.locale || 'ko-KR', viewport: o.vp || { width: 360, height: 640 }, hasTouch: true, acceptDownloads: true, ...(o.mobile ? { isMobile: true, deviceScaleFactor: 2 } : {}) })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ResizeObserver|Failed to load resource/.test(m.text())) p.errs.push(m.text()) })
  await p.goto(`http://localhost:${PORT}/${q}`); await p.waitForFunction(() => window.__stReady, null, { timeout: 30000 }); p.b = b; return p
}
const vis = p => p.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; n = w.nextNode();) { const e = n.parentElement; if (!e || !n.textContent.trim() || ['SCRIPT', 'STYLE'].includes(e.tagName)) continue; const r = e.getBoundingClientRect(); if (e.closest('[hidden]') || r.width === 0 || getComputedStyle(e).visibility === 'hidden' || e.closest('#boot-err')) continue; o.push(n.textContent.trim()) } return o.join(' | ') + ' ' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' | ') })
const fit = q => q.evaluate(() => { const H = innerHeight, W = innerWidth, over = []; if (document.documentElement.scrollHeight > H + 1) over.push('page:' + document.documentElement.scrollHeight); for (const el of document.querySelectorAll('main:not([hidden]) button, #corner button, main:not([hidden]) .receipt, main:not([hidden]) .howCard')) { if (!el.offsetParent) continue; const r = el.getBoundingClientRect(); if (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1) over.push((el.id || el.className) + ':' + Math.round(r.left) + ',' + Math.round(r.top) + '-' + Math.round(r.right) + ',' + Math.round(r.bottom)) } const bs = [...document.querySelectorAll('main:not([hidden]) button, #corner button, main:not([hidden]) .hud')].filter(b => b.offsetParent).map(b => [b.id || b.className, b.getBoundingClientRect()]); for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i][1], b = bs[j][1]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over.push('overlap ' + bs[i][0] + '/' + bs[j][0]) } return over })
async function pass(p, tag) {
  const shot = n => p.screenshot({ path: `${ROOT}/shots/ko-${tag}-${n}.png` })
  const text = async n => { const t = await vis(p); chk(!JP.test(t), `${tag} ${n} に日本語: ${(t.match(/.{0,14}[぀-ヿ一-鿿「」].{0,14}/) || [''])[0]}`); chk(/[가-힣]/.test(t), `${tag} ${n} に韓国語が無い`); const f = await fit(p); chk(!f.length, `${tag} ${n} はみ出し/重なり ${f}`) }
  chk(await p.evaluate(() => document.documentElement.lang) === 'ko', tag + ' lang=ko')
  await p.evaluate(() => st.dbg.pause(true))
  await text('title'); await shot('title')
  await p.click('#bLang'); chk(await p.evaluate(() => !document.getElementById('langMenu').hidden && document.querySelectorAll('#langMenu [data-l]').length === 3), tag + ' 一覧3つ'); await shot('menu')
  chk(await p.evaluate(() => document.querySelector('#langMenu [data-l=ko]').getAttribute('aria-checked')) === 'true', tag + ' ko に印')
  await p.mouse.click(5, 300); chk(await p.evaluate(() => document.getElementById('langMenu').hidden), tag + ' 外で閉じる'); await p.waitForTimeout(800)
  chk((await p.textContent('#bLang')).includes('한국'), tag + ' ボタン 한국')
  await p.click('#bHow'); await text('how'); await shot('how'); await p.click('#bHowGo')
  await p.evaluate(() => { st.dbg.pause(true); st.S.fast = true; st.force.stack(['white', 'blue', 'red', 'white', 'gold', 'blue', 'white', 'red', 'white', 'blue', 'white', 'red']); st.S.combo = 3; st.S.warn = { txt: st.D.TXT.ko.warnBoat, until: 99 }; st.S.tutOn = true; st.S.fast = false; st.dbg.step(70); st.dbg.render() })
  await text('play'); await shot('play')
  await p.evaluate(() => { st.S.view = 'play' }); await p.keyboard.press('p'); await text('pause'); await shot('pause'); await p.keyboard.press('p')
  const toRes = js => p.evaluate(js => { st.dbg.pause(true); eval(js); st.finish(); st.fillResult(true) }, js)
  await toRes("st.S.fast=true; st.force.collapse(1); st.S.fast=false; st.dbg.step(200)"); await p.evaluate(() => { st.S.collapseN = 9; st.S.result = st.computeResult(); st.fillResult(true); st.dbg.step(90); st.dbg.render() })
  await text('crash'); await shot('crash')
  chk(await p.evaluate(() => { const a = document.getElementById('tmSupport'); return !!a && /[가-힣]/.test(a.textContent) }), tag + ' 支援リンク韓国語')
  await toRes("st.start(9); st.dbg.step(60); st.force.stack(Array(st.D.CEIL).fill('white').map((x,i)=>['white','blue','red','gold','black'][i%5])); st.S.ceil = true; st.S.slips = 2"); await p.evaluate(() => { st.dbg.step(90); st.dbg.render() })
  await text('ceil'); await shot('ceil')
  const sh = await p.evaluate(() => { const x = document.querySelector('#bX'); return x ? x.getAttribute('aria-label') : '' }); chk(/[가-힣]/.test(sh), tag + ' Xボタン韓国語 ' + sh)
  await toRes('st.start(10); st.dbg.step(30)'); await p.evaluate(() => { st.dbg.step(60); st.dbg.render() })
  await text('tea'); await shot('tea')
  // 画像カードと投稿文
  const r = await p.evaluate(async () => { const c = await st.makeCard(); return { url: c.toDataURL('image/png') } })
  writeFileSync(`${ROOT}/shots/ko-${tag}-card.png`, Buffer.from(r.url.split(',')[1], 'base64'))
  chk(await p.evaluate(() => { const T = st.D.TXT.ko; const s = T.shareText.replace('{t}', 'x').replace('{n}', 3).replace('{b}', '1,000'); return /엔/.test(s) && !/[぀-ゟ一-鿿]/.test(s.replace('回転寿司の皿タワー', '')) }), tag + ' 投稿文')
  chk(p.errs.length === 0, tag + ' errors ' + p.errs.slice(0, 3))
}
// 辞書の抜け
{ const p = await open(chromium)
  const miss = await p.evaluate(() => { const o = [], D = st.D, ja = D.TXT.ja, ko = D.TXT.ko
    for (const k of Object.keys(ja)) { if (!(k in ko)) { o.push(k); continue } if (JSON.stringify(ko[k]).match(/[぀-ヿ一-鿿]/) && k !== 'shareText') o.push(k + ' かな漢字') }
    for (const a of [...D.PLATES, ...D.TIERS, D.BREAKER]) { if (!a.ko) o.push('ko ' + a.id); if (a.lko === undefined && a.lja) o.push('lko ' + a.id) }
    return o })
  chk(miss.length === 0, '辞書の抜け ' + miss.join(',')); await p.b.close() }
{ const p = await open(chromium); await pass(p, 'c360')
  await p.evaluate(() => st.title())
  for (const [l, k] of [['en', 'Take a seat'], ['ja', 'いらっしゃいませ'], ['ko', '어서 오세요']]) { await p.click('#bLang'); await p.click(`#langMenu [data-l=${l}]`); chk((await p.textContent('#bStart')).trim() === k, '切替 ' + l) }
  await p.reload(); await p.waitForFunction(() => window.__stReady); chk((await p.textContent('#bStart')).trim() === '어서 오세요', '保存値で韓国語'); await p.b.close() }
{ const p = await open(chromium, { locale: 'ja-JP' }, '?lang=ko'); chk((await p.textContent('#bStart')).trim() === '어서 오세요', '?lang=ko'); await p.b.close() }
{ const p = await open(chromium, { locale: 'en-US' }); chk((await p.textContent('#bStart')).trim() === 'Take a seat', 'en-US は英語'); await p.b.close() }
{ const p = await open(chromium, { locale: 'ja-JP' }); chk((await p.textContent('#bStart')).trim() === 'いらっしゃいませ', 'ja-JP は日本語'); await p.b.close() }
{ const p = await open(chromium, { vp: { width: 390, height: 844 } }); await pass(p, 'c390'); await p.b.close() }
{ const p = await open(webkit, { vp: { width: 390, height: 844 }, mobile: true }); await pass(p, 'w390'); await p.b.close() }
server.kill(); console.log(`ok ${ok} ng ${ng}`); process.exit(ng ? 1 : 0)
