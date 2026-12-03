'use strict';

const API = 'https://trcreeper-ai-practice-works.playfultapioca1.chatgpt.site/api/works';
const MAX_BYTES = 8 * 1024 * 1024;
const $ = id => document.getElementById(id);
const prefix = 'ai-practice:works:';
const memory = new Map();
const workId = new URLSearchParams(location.search).get('id');
const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
});

function remember(key, value) {
  memory.set(key, value);
  try { sessionStorage.setItem(prefix + key, value); } catch { /* Private browsing may block storage. */ }
}

function recall(key) {
  if (memory.has(key)) return memory.get(key);
  try { return sessionStorage.getItem(prefix + key) || ''; } catch { return ''; }
}

function readClassLink() {
  const fragment = new URLSearchParams(location.hash.slice(1));
  const code = fragment.get('join')?.trim().toUpperCase();
  if (code) {
    remember('class', code);
    history.replaceState(null, '', location.pathname + location.search);
  }
  return recall('class');
}

function workUrl(id) {
  const url = new URL('./', location.href);
  url.searchParams.set('id', id);
  return url.href;
}

function notice(element, text, error = false) {
  if (element.textContent !== text) element.textContent = text;
  element.classList.toggle('error', error);
}

async function api(path = '', options = {}) {
  let result;
  try {
    result = await fetch(API + path, { credentials: 'omit', cache: 'no-store', ...options });
  } catch {
    throw new Error('未能连接作品服务，请检查网络后重试。');
  }
  if (!result.ok) {
    let body;
    try { body = await result.json(); } catch { /* An upstream error may be an HTML page. */ }
    const error = new Error(body?.error || '作品服务暂时不可用，请稍后重试。');
    error.status = result.status;
    throw error;
  }
  return result;
}

function caption(work) {
  const author = work.author || '未署名';
  const size = work.bytes >= 1024 * 1024
    ? (work.bytes / 1024 / 1024).toFixed(1) + ' MiB'
    : Math.max(1, Math.round(work.bytes / 1024)) + ' KiB';
  return [author, dateFormat.format(new Date(work.createdAt)), size].join(' · ');
}

function showWall() {
  let revision = null;
  let listing = false;
  let refreshAfterRead = false;
  let publishing = false;
  let receipt = null;
  const form = $('upload');
  const file = $('file');
  const code = $('class-code');
  code.value = readClassLink();
  $('code-row').hidden = Boolean(code.value);

  async function refresh(afterPublish = false) {
    if (listing) {
      if (afterPublish === true) refreshAfterRead = true;
      return;
    }
    listing = true;
    $('refresh').disabled = true;
    try {
      const { works } = await (await api()).json();
      const ids = works.map(item => item.id).join(',');
      if (revision !== ids) {
        const rows = works.map(work => {
          const link = document.createElement('a');
          link.className = 'work-link';
          link.href = workUrl(work.id);
          const title = document.createElement('strong');
          title.textContent = work.title;
          const byline = document.createElement('span');
          byline.textContent = caption(work);
          link.append(title, byline);
          const row = document.createElement('li');
          row.append(link);
          return row;
        });
        $('works-list').replaceChildren(...rows);
        revision = ids;
      }
      notice($('list-status'), works.length ? '共 ' + works.length + ' 份作品' : '还没有作品。第一份提交会出现在这里。');
    } catch (error) {
      notice($('list-status'), error.message, true);
    } finally {
      listing = false;
      $('refresh').disabled = false;
      if (refreshAfterRead) {
        refreshAfterRead = false;
        void refresh();
      }
    }
  }

  function resetUpload() {
    receipt = null;
    $('just-published').hidden = true;
    notice($('upload-status'), '');
  }
  file.addEventListener('change', resetUpload);
  $('author').addEventListener('input', resetUpload);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (publishing) return;
    const picked = file.files;
    if (picked.length !== 1 || !/^.+\.html$/i.test(picked[0].name)) {
      notice($('upload-status'), '请选择一个 .html 文件。', true);
      return;
    }
    const html = picked[0];
    if (!html.size || html.size > MAX_BYTES) {
      notice($('upload-status'), '请选择非空且不超过 8 MiB 的 HTML。', true);
      return;
    }
    if (!code.value.trim()) {
      $('code-row').hidden = false;
      notice($('upload-status'), '请输入课堂提交码，或重新打开老师发的课堂链接。', true);
      code.focus();
      return;
    }
    if (!receipt) {
      receipt = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
    }
    const author = $('author');
    const publish = $('publish');
    publishing = true;
    for (const field of [file, author, code, publish]) field.disabled = true;
    publish.textContent = '正在发布…';
    notice($('upload-status'), '正在保存网页，请稍候。');
    $('just-published').hidden = true;
    try {
      const response = await api('', {
        method: 'POST',
        headers: {
          'Content-Type': 'text/html',
          'X-Class-Code': code.value.trim().toUpperCase(),
          'X-Work-Filename': encodeURIComponent(html.name),
          'X-Work-Author': encodeURIComponent(author.value.trim()),
          'X-Work-Receipt': receipt
        },
        body: html
      });
      const work = await response.json();
      remember('class', code.value.trim().toUpperCase());
      remember('receipt:' + work.id, receipt);
      $('code-row').hidden = true;
      receipt = null;
      file.value = '';
      $('just-published').href = workUrl(work.id);
      $('just-published').hidden = false;
      notice($('upload-status'), '已发布《' + work.title + '》。');
      void refresh(true);
    } catch (error) {
      if (error.status === 403) {
        $('code-row').hidden = false;
        remember('class', '');
      }
      notice($('upload-status'), error.message, true);
    } finally {
      for (const field of [file, author, code, publish]) field.disabled = false;
      publish.textContent = '提交并发布';
      publishing = false;
    }
  });
  $('refresh').addEventListener('click', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  setInterval(() => { if (!document.hidden) void refresh(); }, 15000);
  void refresh();
}

async function showWork(id) {
  $('wall').hidden = true;
  $('detail').hidden = false;
  const status = $('viewer-status');
  if (!/^[a-f0-9]{32}$/.test(id)) {
    notice(status, '作品链接不完整，请返回作品墙重新选择。', true);
    return;
  }
  try {
    const work = await (await api('/' + id)).json();
    const file = await api('/' + id + '/file');
    const original = await file.blob();
    const source = new TextDecoder(work.charset).decode(await original.arrayBuffer());
    const frame = $('work-frame');
    const policy = "default-src 'none'; script-src 'unsafe-inline' https: blob:; style-src 'unsafe-inline' https:; img-src data: blob: https:; font-src data: https:; media-src data: blob: https:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";
    frame.srcdoc = '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + policy + '"><meta name="referrer" content="no-referrer">' + source;
    frame.title = '作品预览 · ' + work.title;
    frame.hidden = false;
    document.title = work.title + ' · 班级作品墙';
    $('work-title').textContent = work.title;
    $('work-info').textContent = caption(work);
    const download = $('download');
    download.href = URL.createObjectURL(original);
    download.download = work.name;
    $('viewer-actions').hidden = false;
    notice(status, '');
  } catch (error) {
    notice(status, error.message, true);
    return;
  }

  $('share').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(workUrl(id));
      notice(status, '作品链接已复制。');
    } catch {
      notice(status, '可以直接复制浏览器地址栏中的作品网址。');
    }
  });
  const receipt = recall('receipt:' + id);
  if (!receipt) return;
  const withdraw = $('withdraw');
  withdraw.hidden = false;
  withdraw.addEventListener('click', async () => {
    if (!window.confirm('撤回这份作品？作品墙将移除它。')) return;
    withdraw.disabled = true;
    try {
      await api('/' + id, { method: 'DELETE', headers: { 'X-Work-Receipt': receipt } });
      remember('receipt:' + id, '');
      location.replace('./');
    } catch (error) {
      notice(status, error.message, true);
      withdraw.disabled = false;
    }
  });
}

if (workId !== null) {
  readClassLink();
  void showWork(workId);
} else {
  showWall();
}
