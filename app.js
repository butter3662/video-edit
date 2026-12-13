'use strict';

// ===== 설정 =====
const TRANS = 1.0;      // 사진이 겹쳐 바뀌는 시간(초)
const FADE_IN = 0.8;    // 처음 밝아지는 시간
const FADE_OUT = 1.2;   // 마지막 어두워지는 시간
const MIN_DUR = 2, MAX_DUR = 20;
const FPS = 30;

const state = {
  photos: [],          // 화면 목록: {id, pics:[{img,bg,thumb}], dur, caption, open}
  musicId: 'calm01',
  cat: 'calm',
  orient: 'land',
  zoom: true,
  allDur: 4,
  font: 'noto',
  fontSize: 'l',
};
const MAX_PICS = 4;   // 한 화면에 넣을 수 있는 사진 수

// 자막 글씨체 (구글 웹폰트)
const FONTS = [
  { id: 'noto',   name: '또박또박 고딕 (기본)', family: 'Noto Sans KR',    weight: 700, scale: 1 },
  { id: 'myeong', name: '단정한 명조',          family: 'Nanum Myeongjo',  weight: 700, scale: 1 },
  { id: 'gowun',  name: '고운 바탕',            family: 'Gowun Batang',    weight: 700, scale: 1 },
  { id: 'pen',    name: '붓펜 손글씨',          family: 'Nanum Pen Script', weight: 400, scale: 1.35 },
  { id: 'gaegu',  name: '귀여운 손글씨',        family: 'Gaegu',           weight: 700, scale: 1.15 },
  { id: 'jua',    name: '동글동글 글씨',        family: 'Jua',             weight: 400, scale: 1 },
  { id: 'dohyeon',name: '반듯한 굵은 글씨',     family: 'Do Hyeon',        weight: 400, scale: 1.05 },
  { id: 'blackhan',name: '아주 굵은 글씨',      family: 'Black Han Sans',  weight: 400, scale: 1 },
];
const FONT_SIZES = { m: { name: '보통', k: 0.8 }, l: { name: '크게', k: 1 }, xl: { name: '아주 크게', k: 1.25 } };
const FALLBACK_FONT = '"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
function curFont() { return FONTS.find((f) => f.id === state.font) || FONTS[0]; }
function fontCss(f, px) { return `${f.weight} ${px}px "${f.family}",${FALLBACK_FONT}`; }
let nextId = 1;

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const ctx = canvas.getContext('2d');

// ===== 시간 계산 =====
function fmt(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
function fmtKo(sec) {
  sec = Math.round(sec);
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m === 0) return `${s}초`;
  return s === 0 ? `${m}분` : `${m}분 ${s}초`;
}
function layout() {
  const starts = [];
  let t = 0;
  for (const p of state.photos) { starts.push(t); t += p.dur; }
  const photosEnd = t;
  const total = photosEnd;
  return { starts, photosEnd, total };
}
function currentMusic() { return MUSIC.find((m) => m.id === state.musicId) || null; }

// ===== 사진 불러오기 =====
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => resolve({ im, url });
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('load')); };
    im.src = url;
  });
}
async function addFiles(files) {
  const list = Array.from(files).filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(f.name));
  if (!list.length) return;
  $('loading').hidden = false;
  let failed = 0;
  for (const f of list) {
    try {
      const { im, url } = await loadImage(f);
      // 큰 사진은 줄여서 보관 (긴 쪽 1920px)
      const scale = Math.min(1, 1920 / Math.max(im.naturalWidth, im.naturalHeight));
      const w = Math.max(1, Math.round(im.naturalWidth * scale));
      const h = Math.max(1, Math.round(im.naturalHeight * scale));
      const img = document.createElement('canvas');
      img.width = w; img.height = h;
      img.getContext('2d').drawImage(im, 0, 0, w, h);
      // 흐린 배경용 아주 작은 그림
      const bg = document.createElement('canvas');
      bg.width = 24; bg.height = Math.max(1, Math.round(24 * h / w));
      const bctx = bg.getContext('2d');
      bctx.imageSmoothingQuality = 'high';
      bctx.drawImage(img, 0, 0, bg.width, bg.height);
      // 목록에 보일 작은 그림
      const th = document.createElement('canvas');
      const ts = 400 / Math.max(w, h);
      th.width = Math.round(w * ts); th.height = Math.round(h * ts);
      th.getContext('2d').drawImage(img, 0, 0, th.width, th.height);
      URL.revokeObjectURL(url);
      state.photos.push({ id: nextId++, pics: [{ img, bg, thumb: th.toDataURL('image/jpeg', 0.8) }], dur: state.allDur, caption: '' });
    } catch (e) { failed++; }
  }
  $('loading').hidden = true;
  if (failed) alert(`사진 ${failed}장은 열 수 없어서 빼고 넣었습니다.`);
  renderPhotos();
  drawAt(0);
}

// ===== 사진 목록 화면 =====
function renderPhotos() {
  const has = state.photos.length > 0;
  $('emptyMsg').hidden = has;
  $('photoTools').hidden = !has;
  const { starts, total } = layout();
  const list = $('photoList');
  list.innerHTML = '';
  state.photos.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'photo-item' + (p.open ? ' open' : '');
    li.innerHTML = `
      <button type="button" class="p-summary" data-act="toggle" aria-expanded="${p.open ? 'true' : 'false'}">
        <span class="p-thumbs"></span>
        <span class="p-sum-text">
          <span class="p-sum-title">${i + 1}번 ${p.pics.length > 1 ? '화면' : '사진'}</span>
          <span class="p-sum-time"><b>${p.dur}초</b>${p.pics.length > 1 ? ` · <small>사진 ${p.pics.length}장</small>` : ''}<span class="range"> · ${fmt(starts[i])}~${fmt(starts[i] + p.dur)}</span></span>
          <span class="p-sum-cap"></span>
        </span>
        <span class="p-toggle">${p.open ? '접기 ▲' : '펼치기 ▼'}</span>
      </button>
      <div class="p-body">
      <div class="p-pics">
        <div class="p-pic-grid"></div>
        <button type="button" class="small-btn merge" data-act="merge"
          ${i === state.photos.length - 1 || p.pics.length + state.photos[Math.min(i + 1, state.photos.length - 1)].pics.length > MAX_PICS ? 'disabled' : ''}>
          ＋ 다음 사진도 이 화면에 같이 넣기</button>
        <p class="merge-hint">${i === state.photos.length - 1 ? '마지막 칸이라 합칠 다음 사진이 없습니다.'
          : p.pics.length >= MAX_PICS ? `한 화면에는 사진을 ${MAX_PICS}장까지 넣을 수 있습니다.`
          : '누르면 바로 아래 칸의 사진이 이 화면에 함께 나옵니다.'}</p>
      </div>
      <div>
        <div class="p-range">${fmt(starts[i])} 부터 ${fmt(starts[i] + p.dur)} 까지 보여요</div>
        <div class="p-row">
          <span>보이는 시간</span>
          <div class="stepper">
            <button type="button" class="step-btn" data-act="minus" aria-label="1초 줄이기">−</button>
            <span class="step-val">${p.dur}초</span>
            <button type="button" class="step-btn" data-act="plus" aria-label="1초 늘리기">＋</button>
          </div>
        </div>
        <textarea class="caption" rows="2" placeholder="자막 쓰기 (안 써도 됩니다)"></textarea>
        <div class="p-actions">
          <button type="button" class="small-btn" data-act="up" ${i === 0 ? 'disabled' : ''}>▲ 앞으로</button>
          <button type="button" class="small-btn" data-act="down" ${i === state.photos.length - 1 ? 'disabled' : ''}>▼ 뒤로</button>
          <button type="button" class="small-btn" data-act="view">👁 이 화면 보기</button>
          <button type="button" class="small-btn del" data-act="del">✕ 빼기</button>
        </div>
      </div>
      </div>`;
    const thumbs = li.querySelector('.p-thumbs');
    thumbs.classList.toggle('multi', p.pics.length > 1);
    p.pics.forEach((pic) => { const im = document.createElement('img'); im.src = pic.thumb; im.alt = ''; thumbs.appendChild(im); });
    const grid = li.querySelector('.p-pic-grid');
    p.pics.forEach((pic, k) => {
      const box = document.createElement('div');
      box.className = 'p-pic';
      box.innerHTML = `<img alt="${k + 1}번째 사진">` +
        (p.pics.length > 1 ? `<button type="button" class="small-btn split" data-act="split" data-k="${k}">↓ 따로 빼기</button>` : '');
      box.querySelector('img').src = pic.thumb;
      grid.appendChild(box);
    });
    li.querySelector('.p-sum-cap').textContent = p.caption.trim() ? `“${p.caption.trim()}”` : '자막 없음';
    const ta = li.querySelector('.caption');
    ta.value = p.caption;
    ta.addEventListener('input', () => {
      p.caption = ta.value;
      li.querySelector('.p-sum-cap').textContent = p.caption.trim() ? `“${p.caption.trim()}”` : '자막 없음';
      if (!playing) drawAt(layout().starts[state.photos.indexOf(p)] + p.dur / 2);
    });
    li.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      const idx = state.photos.indexOf(p);
      if (act === 'toggle') {
        p.open = !p.open;
        renderPhotos();
        const el = $('photoList').children[state.photos.indexOf(p)];
        if (p.open && el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (act === 'minus') { p.dur = Math.max(MIN_DUR, p.dur - 1); }
      else if (act === 'plus') { p.dur = Math.min(MAX_DUR, p.dur + 1); }
      else if (act === 'up' && idx > 0) { [state.photos[idx - 1], state.photos[idx]] = [state.photos[idx], state.photos[idx - 1]]; }
      else if (act === 'down' && idx < state.photos.length - 1) { [state.photos[idx + 1], state.photos[idx]] = [state.photos[idx], state.photos[idx + 1]]; }
      else if (act === 'del') {
        if (!confirm(p.pics.length > 1 ? `${idx + 1}번 화면(사진 ${p.pics.length}장)을 뺄까요?` : `${idx + 1}번 사진을 뺄까요?`)) return;
        state.photos.splice(idx, 1);
      } else if (act === 'merge') {
        const next = state.photos[idx + 1];
        if (!next || p.pics.length + next.pics.length > MAX_PICS) return;
        p.pics.push(...next.pics);
        if (!p.caption.trim() && next.caption.trim()) p.caption = next.caption;
        state.photos.splice(idx + 1, 1);
      } else if (act === 'split') {
        const k = +e.target.closest('[data-act]').dataset.k;
        if (p.pics.length < 2) return;
        const [pic] = p.pics.splice(k, 1);
        state.photos.splice(idx + 1, 0, { id: nextId++, pics: [pic], dur: p.dur, caption: '' });
      } else if (act === 'view') {
        stopPreview();
        const t = layout().starts[idx] + p.dur / 2;
        drawAt(t);
        $('stageWrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      renderPhotos();
      if (!playing) drawAt(+$('seek').value);
    });
    list.appendChild(li);
  });
  renderTimeline();
  $('totalTime').textContent = fmtKo(total);
  $('endTime').textContent = fmt(total);
  $('seek').max = Math.max(0.1, total);
  $('makeBtn').disabled = !has;
  $('playBtn').disabled = !has;
}
function renderTimeline() {
  const tl = $('timeline');
  tl.innerHTML = '';
  state.photos.forEach((p, i) => {
    const d = document.createElement('div');
    d.className = 'seg';
    d.style.flex = `${p.dur} 1 0`;
    d.style.backgroundImage = `url(${p.pics[0].thumb})`;
    d.innerHTML = `<b>${i + 1}${p.pics.length > 1 ? ` ·${p.pics.length}장` : ''}</b><span>${p.dur}초</span>`;
    tl.appendChild(d);
  });
}

// ===== 그리기 =====
function setCanvasSize() {
  const [w, h] = state.orient === 'land' ? [1280, 720] : [720, 1280];
  if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// 한 화면 안 사진 칸 나누기 (사진 수와 화면 모양에 따라 자동)
function cellRects(n, W, H) {
  const g = Math.round(Math.min(W, H) * 0.018);
  const land = W >= H;
  const iw = W - g * 2, ih = H - g * 2;
  const R = (x, y, w, h) => ({ x: g + x, y: g + y, w, h });
  if (n === 2) return land
    ? [R(0, 0, (iw - g) / 2, ih), R((iw + g) / 2, 0, (iw - g) / 2, ih)]
    : [R(0, 0, iw, (ih - g) / 2), R(0, (ih + g) / 2, iw, (ih - g) / 2)];
  if (n === 3) return land
    ? [R(0, 0, (iw - g) / 2, ih), R((iw + g) / 2, 0, (iw - g) / 2, (ih - g) / 2), R((iw + g) / 2, (ih + g) / 2, (iw - g) / 2, (ih - g) / 2)]
    : [R(0, 0, iw, (ih - g) / 2), R(0, (ih + g) / 2, (iw - g) / 2, (ih - g) / 2), R((iw + g) / 2, (ih + g) / 2, (iw - g) / 2, (ih - g) / 2)];
  const cw = (iw - g) / 2, ch = (ih - g) / 2;
  return [R(0, 0, cw, ch), R(cw + g, 0, cw, ch), R(0, ch + g, cw, ch), R(cw + g, ch + g, cw, ch)];
}

function drawPhoto(p, idx, t, start, alpha) {
  const W = canvas.width, H = canvas.height;
  // 이 화면이 보이는 구간 (겹치는 시간 포함)
  const v0 = start - TRANS / 2, v1 = start + p.dur + TRANS / 2;
  const prog = clamp01((t - v0) / (v1 - v0));
  const z = state.zoom ? 1 + 0.07 * prog : 1;
  const dir = idx % 2 === 0 ? 1 : -1;
  const first = p.pics[0];

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // 흐린 배경 (첫 사진)
  const bs = Math.max(W / first.bg.width, H / first.bg.height) * 1.15;
  ctx.drawImage(first.bg, (W - first.bg.width * bs) / 2, (H - first.bg.height * bs) / 2, first.bg.width * bs, first.bg.height * bs);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, W, H);
  if (p.pics.length === 1) {
    // 한 장: 잘리지 않게 화면에 맞춤
    const s = Math.min(W / first.img.width, H / first.img.height) * z;
    const w = first.img.width * s, h = first.img.height * s;
    const pan = state.zoom ? dir * (prog - 0.5) * W * 0.015 : 0;
    ctx.drawImage(first.img, (W - w) / 2 + pan, (H - h) / 2, w, h);
  } else {
    // 여러 장: 칸마다 꽉 채워서 (가장자리는 조금 잘림)
    const rects = cellRects(p.pics.length, W, H);
    p.pics.forEach((pic, k) => {
      const r = rects[k];
      ctx.save();
      roundRect(r.x, r.y, r.w, r.h, Math.min(r.w, r.h) * 0.03);
      ctx.clip();
      const s = Math.max(r.w / pic.img.width, r.h / pic.img.height) * z;
      const w = pic.img.width * s, h = pic.img.height * s;
      ctx.drawImage(pic.img, r.x + (r.w - w) / 2, r.y + (r.h - h) / 2, w, h);
      ctx.restore();
    });
  }
  // 자막
  if (p.caption.trim()) drawCaption(p.caption.trim());
  ctx.restore();
}

function wrapText(text, maxW) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width <= maxW) { line = test; continue; }
      if (line) lines.push(line);
      // 한 단어가 너무 길면 글자 단위로 자름
      if (ctx.measureText(word).width > maxW) {
        let part = '';
        for (const ch of word) {
          if (ctx.measureText(part + ch).width > maxW) { lines.push(part); part = ch; }
          else part += ch;
        }
        line = part;
      } else line = word;
    }
    lines.push(line);
  }
  return lines.filter((l, i, a) => l !== '' || (i > 0 && i < a.length - 1));
}

function drawCaption(text) {
  const W = canvas.width, H = canvas.height;
  const f = curFont();
  const fs = Math.round(Math.min(W, H) * (state.orient === 'land' ? 0.075 : 0.068) * FONT_SIZES[state.fontSize].k * f.scale);
  ctx.font = fontCss(f, fs);
  requestFontGlyphs(text);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let lines = wrapText(text, W * 0.86);
  if (lines.length > 4) lines = lines.slice(0, 4);
  const lh = fs * 1.3;
  const boxH = lines.length * lh + fs * 0.7;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const boxW = Math.min(W * 0.94, widest + fs * 1.4);
  const bottom = H - H * (state.orient === 'land' ? 0.06 : 0.1);
  const top = bottom - boxH;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect((W - boxW) / 2, top, boxW, boxH, fs * 0.4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, top + fs * 0.35 + lh * (i + 0.5)));
}
// 자막에 쓴 글자가 들어 있는 글꼴 조각을 미리 받아 둔다 (받으면 다시 그림)
const fontReq = new Set();
function requestFontGlyphs(text) {
  if (!document.fonts) return;
  const f = curFont();
  const key = f.id + '|' + text;
  if (fontReq.has(key)) return;
  fontReq.add(key);
  document.fonts.load(fontCss(f, 40), text).then(() => { if (!playing) drawAt(+$('seek').value); }).catch(() => {});
}
async function ensureFontsReady() {
  if (!document.fonts) return;
  const f = curFont();
  const text = state.photos.map((p) => p.caption).join('') || '가';
  try {
    await Promise.race([document.fonts.load(fontCss(f, 40), text), new Promise((r) => setTimeout(r, 8000))]);
  } catch (e) {}
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawAt(t) {
  setCanvasSize();
  const W = canvas.width, H = canvas.height;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const n = state.photos.length;
  const { starts, photosEnd, total } = layout();
  if (!n) {
    ctx.fillStyle = '#bbb';
    ctx.font = `bold ${Math.round(Math.min(W, H) * 0.06)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('사진을 넣으면 여기에 보입니다', W / 2, H / 2);
    return;
  }
  if (t < photosEnd) {
    // 지금 보이는 사진 i
    let i = 0;
    while (i < n - 1 && t >= starts[i + 1]) i++;
    const end = starts[i] + state.photos[i].dur;
    if (i < n - 1 && t > end - TRANS / 2) {
      // 다음 사진으로 넘어가는 중
      const a = clamp01((t - (end - TRANS / 2)) / TRANS);
      drawPhoto(state.photos[i], i, t, starts[i], 1);
      drawPhoto(state.photos[i + 1], i + 1, t, starts[i + 1], a);
    } else if (i > 0 && t < starts[i] + TRANS / 2) {
      // 이전 사진에서 넘어오는 중
      const a = clamp01((t - (starts[i] - TRANS / 2)) / TRANS);
      drawPhoto(state.photos[i - 1], i - 1, t, starts[i - 1], 1);
      drawPhoto(state.photos[i], i, t, starts[i], a);
    } else {
      drawPhoto(state.photos[i], i, t, starts[i], 1);
    }
    // 처음·끝 검은 화면 전환
    const dark = 1 - clamp01(t / FADE_IN) * clamp01((photosEnd - t) / FADE_OUT);
    if (dark > 0) {
      ctx.globalAlpha = dark;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }
}

// ===== 소리 =====
const bgm = new Audio();
bgm.preload = 'auto';
bgm.loop = true;
const tester = new Audio();
let actx = null, gainNode = null, recDest = null;
function ensureAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  actx = new AC();
  const src = actx.createMediaElementSource(bgm);
  gainNode = actx.createGain();
  src.connect(gainNode);
  gainNode.connect(actx.destination);
  recDest = actx.createMediaStreamDestination();
  gainNode.connect(recDest);
}
function musicGain(t, total) {
  // 처음 1초 커지고, 마지막 3초 작아짐
  return clamp01(t / 1) * clamp01((total - t) / 3);
}
function startMusicAt(t) {
  const m = currentMusic();
  if (!m) return Promise.resolve();
  if (!bgm.src.endsWith(`music/${m.id}.mp3`)) bgm.src = `music/${m.id}.mp3`;
  const seekTo = () => { try { bgm.currentTime = t % (bgm.duration || m.dur); } catch (e) {} };
  if (bgm.readyState >= 1) seekTo(); else bgm.addEventListener('loadedmetadata', seekTo, { once: true });
  return bgm.play().catch(() => {});
}
function stopMusic() { bgm.pause(); }

// ===== 미리 보기 =====
let playing = false, rafId = 0, t0 = 0, startOffset = 0, onFrame = null;
function loop() {
  const { total } = layout();
  const t = startOffset + (performance.now() - t0) / 1000;
  if (gainNode) gainNode.gain.value = musicGain(t, total);
  drawAt(Math.min(t, total));
  $('seek').value = Math.min(t, total);
  $('curTime').textContent = fmt(t);
  if (onFrame) onFrame(t, total);
  if (t >= total) { finishPlayback(); return; }
  rafId = requestAnimationFrame(loop);
}
async function startPlayback(from) {
  ensureAudio();
  await ensureFontsReady();
  stopTester();
  if (gainNode) gainNode.gain.value = 0;
  await startMusicAt(from);
  startOffset = from;
  t0 = performance.now();
  playing = true;
  rafId = requestAnimationFrame(loop);
}
function stopPreview() {
  if (!playing) return;
  playing = false;
  cancelAnimationFrame(rafId);
  stopMusic();
  $('playBtn').textContent = '▶ 미리 보기';
}
let playbackDone = null;
function finishPlayback() {
  playing = false;
  cancelAnimationFrame(rafId);
  stopMusic();
  $('playBtn').textContent = '▶ 미리 보기';
  if (playbackDone) { const f = playbackDone; playbackDone = null; f(); }
}
$('playBtn').addEventListener('click', () => {
  if (playing) { stopPreview(); return; }
  let from = +$('seek').value;
  if (from >= layout().total - 0.2) from = 0;
  $('playBtn').textContent = '■ 멈추기';
  onFrame = null;
  startPlayback(from);
});
$('seek').addEventListener('input', () => {
  const t = +$('seek').value;
  $('curTime').textContent = fmt(t);
  if (playing) {
    startOffset = t; t0 = performance.now();
    const m = currentMusic();
    if (m) try { bgm.currentTime = t % (bgm.duration || m.dur); } catch (e) {}
  } else drawAt(t);
});

// ===== 영상 만들기 =====
let recorder = null, cancelled = false, wakeLock = null, resultUrl = null;
function pickMime() {
  const list = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4',
    'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  for (const m of list) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
$('makeBtn').addEventListener('click', async () => {
  if (!state.photos.length) return;
  stopPreview();
  stopTester();
  cancelled = false;
  $('overlay').hidden = false;
  setProgress(0);
  try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
  // 1순위: 한 장면씩 그려서 정상 mp4로 인코딩 (길이 정보가 정확히 들어감)
  if (window.VideoEncoder && window.VideoFrame && window.Mp4Muxer) {
    try {
      const out = await encodeMp4();
      $('overlay').hidden = true;
      releaseWake();
      if (out) showResult(out, 'video/mp4');
      return;
    } catch (err) {
      console.warn('WebCodecs 인코딩 실패, 녹화 방식으로 바꿈', err);
      if (cancelled) { $('overlay').hidden = true; releaseWake(); return; }
    }
  }
  // 2순위: 예전 브라우저용 실시간 녹화
  recordRealtime();
});

// ----- 정상 mp4 인코딩 (WebCodecs + mp4-muxer) -----
const yieldUI = () => new Promise((r) => setTimeout(r, 0));
async function pickVideoConfig(W, H) {
  for (const codec of ['avc1.4d0028', 'avc1.42001f', 'avc1.640028', 'avc1.42e01f']) {
    const cfg = { codec, width: W, height: H, bitrate: 5000000, framerate: FPS, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) {}
  }
  return null;
}
async function pickAudioConfig() {
  if (!window.AudioEncoder || !window.AudioData) return null;
  const tries = [
    { muxCodec: 'aac', cfg: { codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 2, bitrate: 128000 } },
    { muxCodec: 'opus', cfg: { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 } },
  ];
  for (const t of tries) {
    try { if ((await AudioEncoder.isConfigSupported(t.cfg)).supported) return t; } catch (e) {}
  }
  return null;
}
async function renderBgmAudio(total, sampleRate) {
  // 배경음악을 영상 길이에 맞춰 미리 만들어 둔다 (반복 + 처음 1초 커짐 + 마지막 3초 작아짐)
  const m = currentMusic();
  const AC = window.AudioContext || window.webkitAudioContext;
  const buf = await (await fetch(`music/${m.id}.mp3`)).arrayBuffer();
  const tmp = new AC();
  const decoded = await new Promise((res, rej) => tmp.decodeAudioData(buf, res, rej));
  tmp.close && tmp.close();
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const off = new OAC(2, Math.ceil(total * sampleRate), sampleRate);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.loop = true;
  const g = off.createGain();
  g.gain.setValueAtTime(0, 0);
  g.gain.linearRampToValueAtTime(1, Math.min(1, total / 2));
  g.gain.setValueAtTime(1, Math.max(0, total - 3));
  g.gain.linearRampToValueAtTime(0, total);
  src.connect(g); g.connect(off.destination);
  src.start(0);
  return await off.startRendering();
}
async function encodeMp4() {
  await ensureFontsReady();
  setCanvasSize();
  const W = canvas.width, H = canvas.height;
  const { total } = layout();
  const vcfg = await pickVideoConfig(W, H);
  if (!vcfg) throw new Error('no h264 encoder');
  const music = currentMusic();
  const acfg = music ? await pickAudioConfig() : null;
  if (music && !acfg) throw new Error('no audio encoder');

  const muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(),
    video: { codec: 'avc', width: W, height: H, frameRate: FPS },
    audio: acfg ? { codec: acfg.muxCodec, numberOfChannels: 2, sampleRate: acfg.cfg.sampleRate } : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  let encErr = null;
  const venc = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { encErr = e; },
  });
  venc.configure(vcfg);

  // 음악 먼저 인코딩 (진행률 0~10%)
  if (acfg) {
    const sr = acfg.cfg.sampleRate;
    const audio = await renderBgmAudio(total, sr);
    if (cancelled) return null;
    const aenc = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (e) => { encErr = e; },
    });
    aenc.configure(acfg.cfg);
    const L = audio.getChannelData(0), R = audio.getChannelData(1);
    const N = 4096;
    for (let off = 0; off < audio.length; off += N) {
      const n = Math.min(N, audio.length - off);
      const data = new Float32Array(n * 2);
      data.set(L.subarray(off, off + n), 0);
      data.set(R.subarray(off, off + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n,
        numberOfChannels: 2, timestamp: Math.round(off / sr * 1e6), data });
      aenc.encode(ad);
      ad.close();
      if (aenc.encodeQueueSize > 20) await yieldUI();
    }
    await aenc.flush();
    aenc.close();
    if (encErr) throw encErr;
    setProgress(0.1);
  }

  // 영상: 한 장면(1/30초)씩 그려서 인코딩 (진행률 10~100%)
  const frames = Math.ceil(total * FPS);
  const base = acfg ? 0.1 : 0;
  for (let f = 0; f < frames; f++) {
    if (cancelled) { try { venc.close(); } catch (e) {} return null; }
    if (encErr) throw encErr;
    drawAt(f / FPS);
    const vf = new VideoFrame(canvas, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    venc.encode(vf, { keyFrame: f % (FPS * 2) === 0 });
    vf.close();
    while (venc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5));
    if (f % 10 === 0) { setProgress(base + (1 - base) * f / frames); await yieldUI(); }
  }
  await venc.flush();
  venc.close();
  if (encErr) throw encErr;
  muxer.finalize();
  setProgress(1);
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

// ----- 예전 방식: 실시간 녹화 (WebCodecs 가 없는 브라우저용) -----
async function recordRealtime() {
  if (!window.MediaRecorder || !canvas.captureStream) {
    $('overlay').hidden = true;
    releaseWake();
    alert('이 인터넷 앱에서는 영상 만들기가 안 됩니다.\n크롬(Chrome)이나 사파리(Safari) 최신 버전으로 열어 주세요.');
    return;
  }
  ensureAudio();
  const mime = pickMime();
  const stream = canvas.captureStream(FPS);
  if (currentMusic()) recDest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
  const chunks = [];
  try {
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : undefined);
  } catch (e) {
    recorder = new MediaRecorder(stream);
  }
  recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    $('overlay').hidden = true;
    releaseWake();
    stream.getVideoTracks().forEach((tr) => tr.stop());
    if (cancelled) return;
    const type = recorder.mimeType || mime || 'video/webm';
    showResult(new Blob(chunks, { type }), type);
  };
  drawAt(0);
  recorder.start();
  onFrame = (t, total) => setProgress(t / total);
  playbackDone = () => { onFrame = null; setTimeout(() => recorder && recorder.state !== 'inactive' && recorder.stop(), 300); };
  startPlayback(0);
}
$('cancelBtn').addEventListener('click', () => {
  cancelled = true;
  playbackDone = null;
  onFrame = null;
  stopPreview();
  playing = false; cancelAnimationFrame(rafId); stopMusic();
  if (recorder && recorder.state !== 'inactive') recorder.stop();
  $('overlay').hidden = true;
  releaseWake();
});
function setProgress(r) {
  const p = Math.round(clamp01(r) * 100);
  $('ovPct').textContent = `${p}%`;
  $('ovBar').style.width = `${p}%`;
}
function releaseWake() { try { wakeLock && wakeLock.release(); } catch (e) {} wakeLock = null; }
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && !$('overlay').hidden && navigator.wakeLock) {
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
  }
});

function showResult(blob, type) {
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = URL.createObjectURL(blob);
  const ext = type.includes('mp4') ? 'mp4' : 'webm';
  const d = new Date();
  const p2 = (x) => String(x).padStart(2, '0');
  const name = `내영상_${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}.${ext}`;
  $('resultVideo').src = resultUrl;
  $('saveBtn').href = resultUrl;
  $('saveBtn').download = name;
  $('fmtHint').textContent = ext === 'mp4'
    ? '저장된 영상은 휴대폰 사진첩이나 컴퓨터의 다운로드 폴더에서 볼 수 있습니다.'
    : '이 영상은 webm 형식입니다. 휴대폰에서 잘 안 열리면 크롬 최신 버전이나 사파리로 다시 만들어 보세요.';
  if (isNativeApp()) {
    // 안드로이드 앱: 갤러리에 저장 / 다른 앱으로 보내기
    $('fmtHint').textContent = '저장하면 휴대폰 갤러리의 「사진영상」 앨범(Movies 폴더)에 들어갑니다.';
    let cachedUri = null;
    const ensureFile = async () => {
      if (!cachedUri) cachedUri = await writeCacheFile(blob, name);
      return cachedUri;
    };
    $('saveBtn').onclick = async (e) => {
      e.preventDefault();
      const btn = $('saveBtn');
      btn.textContent = '저장하는 중…';
      try {
        const uri = await ensureFile();
        await Capacitor.Plugins.VideoSaver.save({ path: uri, name, mime: type.split(';')[0] });
        btn.textContent = '✅ 갤러리에 저장했습니다';
      } catch (err) {
        btn.textContent = '💾 영상 저장하기';
        alert(String(err && err.message).includes('old_android')
          ? '이 휴대폰은 바로 저장이 안 됩니다. 「보내기」로 카톡 나에게 보내기를 이용해 주세요.'
          : '저장하지 못했습니다. 다시 한 번 눌러 주세요.');
      }
    };
    $('shareBtn').hidden = false;
    $('shareBtn').onclick = async () => {
      try {
        const uri = await ensureFile();
        await Capacitor.Plugins.Share.share({ title: '사진 영상', files: [uri] });
      } catch (err) { /* 사용자가 닫음 */ }
    };
  } else {
    $('saveBtn').onclick = null;
    // 공유할 때는 형식 뒤의 ;codecs=... 를 떼고, 파일 이름은 영문으로 (휴대폰 크롬이 거부하지 않게)
    const plainType = type.split(';')[0].trim();
    const shareName = `photo_video_${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}.${ext}`;
    const file = new File([blob], shareName, { type: plainType });
    const canShare = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
    $('shareBtn').hidden = !canShare;
    $('shareBtn').onclick = async () => {
      try {
        await navigator.share({ files: [file] });
      } catch (err) {
        if (err && err.name === 'AbortError') return; // 보내기 창을 그냥 닫은 경우
        alert('이 휴대폰에서는 바로 보내기가 안 됩니다.\n「영상 저장하기」를 누른 뒤, 카카오톡에서 갤러리의 영상을 골라 보내 주세요.');
      }
    };
  }
  $('saveBtn').textContent = '💾 영상 저장하기';
  $('result').hidden = false;
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ===== 안드로이드 앱 지원 =====
function isNativeApp() {
  return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
}
async function writeCacheFile(blob, name) {
  // 영상 파일을 조금씩 잘라 앱 캐시에 쓴다 (3의 배수 크기로 잘라야 base64가 이어 붙는다)
  const FS = Capacitor.Plugins.Filesystem;
  const CHUNK = 3 * 1024 * 1024;
  const path = 'video_out_' + name.replace(/[^\w.]/g, '_');
  const toB64 = (b) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = rej;
    r.readAsDataURL(b);
  });
  for (let off = 0; off < blob.size; off += CHUNK) {
    const data = await toB64(blob.slice(off, off + CHUNK));
    if (off === 0) await FS.writeFile({ path, data, directory: 'CACHE' });
    else await FS.appendFile({ path, data, directory: 'CACHE' });
  }
  const { uri } = await FS.getUri({ path, directory: 'CACHE' });
  return uri;
}

// ===== 글씨체 고르기 =====
function renderFonts() {
  const ul = $('fontList');
  ul.innerHTML = '';
  for (const f of FONTS) {
    const li = document.createElement('li');
    li.className = 'music-card font-card' + (state.font === f.id ? ' selected' : '');
    li.tabIndex = 0;
    li.setAttribute('role', 'button');
    li.innerHTML = `<span class="check">✓</span><div class="m-info"><span class="f-sample"></span><span class="m-sub"></span></div>`;
    const sample = li.querySelector('.f-sample');
    sample.textContent = '우리 가족 행복한 하루';
    sample.style.fontFamily = `"${f.family}",${FALLBACK_FONT}`;
    sample.style.fontWeight = f.weight;
    sample.style.fontSize = `${1.6 * f.scale}rem`;
    li.querySelector('.m-sub').textContent = f.name;
    const pick = () => { state.font = f.id; renderFonts(); if (!playing) drawAt(+$('seek').value); };
    li.addEventListener('click', pick);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    ul.appendChild(li);
  }
  document.querySelectorAll('[data-fsize]').forEach((b) => b.classList.toggle('active', b.dataset.fsize === state.fontSize));
  const f = curFont();
  const st = $('fontSumTitle');
  st.textContent = f.name.replace(' (기본)', '');
  st.style.fontFamily = `"${f.family}",${FALLBACK_FONT}`;
  st.style.fontWeight = f.weight;
  $('fontSumSize').textContent = FONT_SIZES[state.fontSize].name;
}
document.querySelectorAll('[data-fsize]').forEach((b) => b.addEventListener('click', () => {
  state.fontSize = b.dataset.fsize;
  renderFonts();
  if (!playing) drawAt(+$('seek').value);
}));
function setupFold(foldId, btnId, toggleId, onClose) {
  $(btnId).addEventListener('click', () => {
    const fold = $(foldId);
    const open = !fold.classList.contains('open');
    fold.classList.toggle('open', open);
    $(btnId).setAttribute('aria-expanded', String(open));
    $(toggleId).textContent = open ? '접기 ▲' : '펼치기 ▼';
    if (!open && onClose) onClose();
    if (open) fold.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
setupFold('fontFold', 'fontSummary', 'fontToggle');

// ===== 음악 목록 =====
function renderMusic() {
  const ul = $('musicList');
  ul.innerHTML = '';
  for (const m of MUSIC.filter((x) => x.cat === state.cat)) {
    const li = document.createElement('li');
    li.className = 'music-card' + (state.musicId === m.id ? ' selected' : '');
    li.tabIndex = 0;
    li.setAttribute('role', 'button');
    li.innerHTML = `<span class="check">✓</span>
      <div class="m-info"><span class="m-title"></span><span class="m-sub">${fmtKo(m.dur)}</span></div>
      <button type="button" class="listen">▶ 들어보기</button>`;
    li.querySelector('.m-title').textContent = m.title;
    const lb = li.querySelector('.listen');
    if (testerId === m.id && !tester.paused) { lb.textContent = '■ 그만 듣기'; lb.classList.add('playing'); }
    lb.addEventListener('click', (e) => { e.stopPropagation(); toggleTester(m.id); });
    const pick = () => { state.musicId = m.id; renderMusic(); renderPhotos(); };
    li.addEventListener('click', pick);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    ul.appendChild(li);
  }
  $('noMusic').classList.toggle('selected', !state.musicId);
  const cur = currentMusic();
  $('musicSumTitle').textContent = cur ? cur.title : '음악 없음';
  $('musicSumCat').textContent = cur ? (cur.cat === 'calm' ? '잔잔한 노래' : '신나는 노래') : '';
}
setupFold('musicFold', 'musicSummary', 'musicToggle', () => { if (testerId) stopTester(); });
let testerId = null;
function toggleTester(id) {
  if (testerId === id && !tester.paused) { stopTester(); return; }
  stopPreview();
  testerId = id;
  tester.src = `music/${id}.mp3`;
  tester.currentTime = 0;
  tester.play().catch(() => {});
  renderMusic();
}
function stopTester() { tester.pause(); testerId = null; renderMusic(); }
tester.addEventListener('ended', stopTester);
$('noMusic').addEventListener('click', () => { state.musicId = null; renderMusic(); renderPhotos(); });
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
  state.cat = b.dataset.cat;
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
  renderMusic();
}));

// ===== 기타 버튼 =====
$('fileInput').addEventListener('change', async (e) => {
  await addFiles(e.target.files);
  e.target.value = '';
});
function setAll(d) {
  state.allDur = Math.max(MIN_DUR, Math.min(MAX_DUR, d));
  state.photos.forEach((p) => { p.dur = state.allDur; });
  $('allVal').textContent = `${state.allDur}초`;
  renderPhotos();
  if (!playing) drawAt(+$('seek').value);
}
$('allMinus').addEventListener('click', () => setAll(state.allDur - 1));
$('allPlus').addEventListener('click', () => setAll(state.allDur + 1));
$('clearAll').addEventListener('click', () => {
  if (!confirm('넣은 사진을 모두 지울까요?')) return;
  stopPreview();
  state.photos = [];
  renderPhotos();
  drawAt(0);
});
document.querySelectorAll('[data-orient]').forEach((b) => b.addEventListener('click', () => {
  state.orient = b.dataset.orient;
  document.querySelectorAll('[data-orient]').forEach((x) => x.classList.toggle('active', x === b));
  if (!playing) drawAt(+$('seek').value);
}));
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
  state.zoom = b.dataset.zoom === '1';
  document.querySelectorAll('[data-zoom]').forEach((x) => x.classList.toggle('active', x === b));
  if (!playing) drawAt(+$('seek').value);
}));
window.addEventListener('beforeunload', (e) => {
  if (state.photos.length) { e.preventDefault(); e.returnValue = ''; }
});

renderFonts();
renderMusic();
renderPhotos();
drawAt(0);
