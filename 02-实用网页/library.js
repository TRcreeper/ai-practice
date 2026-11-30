'use strict';
const get = selector => document.querySelector(selector);
const categories = ['全部','课程汇报','社团提案','读书分享','其他'];
if (location.protocol === 'file:') {
  const outline = get('a[href="example/自习地点提纲.txt"]');
  outline.removeAttribute('download');
  outline.target = '_blank';
  outline.rel = 'noopener';
  outline.textContent = '打开示例提纲另存';
}
const objectUrls = new Map();
let activeCategory = '全部';
let localRecords = [];
let databasePromise;

function database() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('freshman-template-shelf-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('templates', {keyPath:'id'});
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); databasePromise = undefined; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => { databasePromise = undefined; throw error; });
  }
  return databasePromise;
}
async function transaction(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('templates', mode);
    const request = operation(tx.objectStore('templates'));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error || request.error);
    tx.onabort = () => reject(tx.error || new Error('存储操作中止'));
  });
}
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function urlFor(record, field) {
  const value = record[field];
  if (typeof value === 'string') return value;
  if (!value) return '';
  const key = record.id + ':' + field;
  if (!objectUrls.has(key)) objectUrls.set(key, URL.createObjectURL(value));
  return objectUrls.get(key);
}
function filename(record) {
  return record.fileName || record.file.split('/').pop();
}
function action(text, callback, className) {
  const el = node('button', text, className);
  el.type = 'button';
  el.addEventListener('click', callback);
  return el;
}
const setPromptTemplate = window.pptMotion.mount(get('#shelf-motion'), '', prompt => {
  get('#prompt-text').value = prompt;
  get('#copy-status').textContent = '';
});
function showPrompt(record) {
  get('#prompt-title').textContent = '套用《' + record.title + '》';
  setPromptTemplate(filename(record));
  get('#instruction').showModal();
}
async function removeRecord(record) {
  if (!window.confirm('从这台电脑的收藏中移除《' + record.title + '》？')) return;
  try {
    await transaction('readwrite', store => store.delete(record.id));
    for (const field of ['cover','file']) {
      const key = record.id + ':' + field;
      if (objectUrls.has(key)) URL.revokeObjectURL(objectUrls.get(key));
      objectUrls.delete(key);
    }
    await refreshLocal();
    get('#status').textContent = '已移除这条本机收藏。';
  } catch { get('#status').textContent = '移除未完成。请重新打开本页后再试。'; }
}
function card(record) {
  const item = node('article', undefined, 'card');
  const cover = urlFor(record, 'cover');
  if (cover) {
    const img = node('img');
    img.src = cover; img.alt = '《' + record.title + '》的封面';
    item.append(img);
  } else { item.append(node('div', 'PPTX', 'no-cover')); }
  const body = node('div', undefined, 'card-body');
  const meta = node('div', record.category + '　/　', 'meta');
  if (record.local) {
    meta.append('本机收藏');
  } else {
    if (/^https?:\/\//i.test(record.sourceUrl || '')) {
      const source = node('a', record.source || '来源');
      source.href = record.sourceUrl;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      meta.append(source);
    } else {
      meta.append(record.source || '公开模板');
    }
    if (record.pages) meta.append(' · ' + record.pages + ' 页');
  }
  body.append(meta, node('h3', record.title), node('p', record.description));
  const buttons = node('div',undefined,'actions');
  const link = node('a','下载 PPTX','link');
  link.href = urlFor(record,'file'); link.download = filename(record);
  buttons.append(link, action('套用指令', () => showPrompt(record)));
  if (record.local) buttons.append(action('移除', () => removeRecord(record), 'minor'));
  body.append(buttons); item.append(body); return item;
}
function render() {
  const query = get('#query').value.trim().toLocaleLowerCase();
  const all = [...localRecords, ...window.publicTemplates];
  const found = all.filter(record =>
    (activeCategory === '全部' || record.category === activeCategory) &&
    [record.title, record.category, record.description, record.fileName || ''].join(' ').toLocaleLowerCase().includes(query)
  );
  get('#filters').querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.textContent === activeCategory)));
  get('#count').textContent = '显示 ' + found.length + ' 份模板';
  const cards = get('#cards');
  cards.replaceChildren(...found.map(card));
  if (!found.length) {
    const empty = node('div', '没有找到符合条件的模板。', 'empty');
    empty.append(action('显示全部模板', () => { activeCategory='全部'; get('#query').value=''; render(); }));
    cards.append(empty);
  }
}
async function refreshLocal() {
  localRecords = await transaction('readonly', store => store.getAll());
  localRecords.sort((a,b) => b.created - a.created);
  render();
}
for (const name of categories) get('#filters').append(action(name, () => { activeCategory = name; render(); }));
get('#query').addEventListener('input', render);
render();
refreshLocal().catch(() => { get('#status').textContent = '本机存储暂不可用。课程自带的模板可以照常下载。'; });

get('#add').addEventListener('click', () => {
  get('#upload-form').reset(); get('#upload-error').textContent=''; get('#editor').showModal();
});
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
get('#file').addEventListener('change', () => {
  const file = get('#file').files[0];
  if (file) get('#name').value = file.name.replace(/\.pptx$/i,'').slice(0,64);
});
get('#upload-form').addEventListener('submit', async event => {
  event.preventDefault();
  const file = get('#file').files[0];
  const name = get('#name').value.trim();
  const cover = get('#cover').files[0];
  const error = get('#upload-error');
  if (!file || !name) { error.textContent = '请选择文件，并填写模板名称。'; return; }
  get('#save').disabled = true;
  try {
    const magic = new Uint8Array(await file.slice(0,4).arrayBuffer());
    if (!/\.pptx$/i.test(file.name) || magic[0] !== 80 || magic[1] !== 75) { error.textContent = '请选择从 PowerPoint 或 WPS 保存的 .pptx 原件。'; return; }
    if (cover && !['image/jpeg','image/png','image/webp'].includes(cover.type)) { error.textContent = '封面请选择 JPG、PNG 或 WebP 图片。'; return; }
    const id = 'local-' + crypto.getRandomValues(new Uint32Array(4)).join('-');
    await transaction('readwrite', store => store.add({id,local:true,created:Date.now(),title:name,category:get('#category').value,description:file.name,fileName:file.name,file,cover:cover || null}));
    activeCategory='全部'; get('#query').value=''; await refreshLocal();
    get('#editor').close();
    get('#status').textContent = '已把《' + name + '》保存到这台电脑的浏览器。';
  } catch { error.textContent = '浏览器没有完成保存。请检查可用空间，或用普通浏览器窗口打开本地预览网址再试。'; }
  finally { get('#save').disabled = false; }
});
get('#copy-prompt').addEventListener('click', async () => {
  const field = get('#prompt-text');
  try { await navigator.clipboard.writeText(field.value); get('#copy-status').textContent = '已复制。'; }
  catch { field.focus(); field.select(); get('#copy-status').textContent = '已选中提示词，请按 Ctrl+C 或 ⌘C。'; }
});
