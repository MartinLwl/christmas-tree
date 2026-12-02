"use strict";

const CARD_COUNT = 64;
const DURATION_MS = 5000;
const HEART_PEAK_SCALE = 1.045;
const palettes = [
  ["#fff9fa", "#f5dce5", "#b46b89"],
  ["#fcfaff", "#e7dff5", "#9275b7"],
  ["#f8fcff", "#ddecf7", "#6e99b5"],
  ["#f8fffb", "#dcefe6", "#6d9a88"],
  ["#fffcf5", "#f5e8cc", "#b79961"],
  ["#fff9f6", "#f6e0d5", "#bb8b76"],
];

// 计算半边后按等弧长取点，再接上左半边；顺序始终为右下、左上。
function heartPoints(count, width, height, cardWidth, cardHeight) {
  const outline = Array.from({ length: 601 }, (_, i) => {
    const t = i / 600 * Math.PI;
    return [16 * Math.sin(t) ** 3,
      -(13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t))];
  });
  const minY = Math.min(...outline.map(p => p[1]));
  const maxY = Math.max(...outline.map(p => p[1]));
  const centerY = (minY + maxY) / 2;
  // 让轮廓充分展开；给心跳最大幅度预留空间，始终保持两轴同比缩放。
  const scale = Math.max(0, Math.min((width * .96 / HEART_PEAK_SCALE - cardWidth) / 32,
    (height * .99 / HEART_PEAK_SCALE - cardHeight) / (maxY - minY)));
  const path = outline.map(([x, y]) => [width/2 + x*scale, height/2 + (y-centerY)*scale]);
  const distances = [0];
  for (let i = 1; i < path.length; i++) {
    distances.push(distances[i-1] + Math.hypot(path[i][0]-path[i-1][0], path[i][1]-path[i-1][1]));
  }
  const right = [];
  let segment = 1;
  for (let i = 0; i < count/2; i++) {
    const target = distances.at(-1) * (i+.5) / (count/2);
    while (segment < distances.length-1 && distances[segment] < target) segment++;
    const span = distances[segment] - distances[segment-1];
    const mix = span ? (target-distances[segment-1])/span : 0;
    right.push(path[segment-1].map((value, axis) => value + (path[segment][axis]-value)*mix));
  }
  return [...right, ...right.map(([x,y]) => [width-x,y]).reverse()];
}

const stage = document.getElementById("stage");
const cards = document.getElementById("cards");
const experience = document.getElementById("experience");
const endScreen = document.getElementById("end-screen");
const controls = document.getElementById("controls");
const status = document.getElementById("status");
const cakeScreen = document.getElementById("cake-screen");
const cakeEntry = document.getElementById("enter-cake");
const countdown = document.getElementById("birthday-countdown");
let recipient = null;
let cardMessages = [];
let cake = null;
let cakeNavigation = 0;
let frame = 0;
let generation = 0;
let nodes = [];
let positions = [];
let cardWidth = 194;
let cardHeight = 120;
let active = false;
let heartbeatTimer = 0;
let cardInteraction=null;

const BACKGROUND_MUSIC = { src: "audio/birthday-starlight.wav?v=1", title: "星光落在窗边" };
let backgroundAudio = null;
let musicEnabled = false;
let musicWanted = false;
let musicPreference = null;
let musicRequest = 0;
let musicFade = 0;

function updateMusicButton() {
  const available = Boolean(BACKGROUND_MUSIC.src);
  const button = document.getElementById("music");
  button.hidden = !available;
  document.getElementById("music-divider").hidden = !available;
  button.setAttribute("aria-pressed", String(musicWanted));
  button.setAttribute('aria-busy',String(musicWanted&&!musicEnabled));
  button.title = musicWanted ? `关闭音乐 · ${BACKGROUND_MUSIC.title}` : `播放 ${BACKGROUND_MUSIC.title}`;
  document.getElementById("music-label").textContent = musicWanted ? "静音" : "音乐";
  const cakeMusic=document.getElementById('cake-music');cakeMusic.hidden=!available;
  cakeMusic.setAttribute('aria-pressed',String(musicWanted));cakeMusic.setAttribute('aria-busy',String(musicWanted&&!musicEnabled));
  cakeMusic.textContent = musicWanted ? '♫ 静音' : '♫ 音乐';
  cakeMusic.setAttribute('aria-label',button.title);cakeMusic.title=button.title;
}

function musicVolume(){return document.querySelector('#card-reader[open],#wish-letter-dialog[open]') ? .16 : .38;}
function fadeMusicTo(target,duration,request=musicRequest){
  cancelAnimationFrame(musicFade);if(!backgroundAudio)return;
  const start=backgroundAudio.volume,started=performance.now();
  function tick(now){
    if(request!==musicRequest)return;const t=Math.min(1,(now-started)/duration),ease=t*t*(3-2*t);
    backgroundAudio.volume=start+(target-start)*ease;
    if(t<1)musicFade=requestAnimationFrame(tick);
    else if(target===0&&!musicWanted){backgroundAudio.pause();musicEnabled=false;updateMusicButton();}
  }
  musicFade=requestAnimationFrame(tick);
}
async function setMusic(enabled,immediate=false) {
  const request = ++musicRequest;
  musicWanted=Boolean(enabled&&BACKGROUND_MUSIC.src);cancelAnimationFrame(musicFade);
  if (!musicWanted) {
    musicEnabled = false;
    if (backgroundAudio){
      if(immediate||document.hidden||backgroundAudio.paused){backgroundAudio.volume=0;backgroundAudio.pause();}
      else fadeMusicTo(0,260,request);
    }
    updateMusicButton();
    return;
  }
  updateMusicButton();
  try {
    if (!backgroundAudio||backgroundAudio.error) {
      backgroundAudio?.pause();
      backgroundAudio = new Audio(BACKGROUND_MUSIC.src);
      backgroundAudio.loop = true;
      backgroundAudio.volume = 0;
      backgroundAudio.preload = "none";
    }
    // Call play inside the original click handler, before any await, for mobile browsers.
    await backgroundAudio.play();
    if (request !== musicRequest){if(!musicWanted)backgroundAudio.pause();return;}
    musicEnabled = true;
    fadeMusicTo(musicVolume(),1400,request);
    updateMusicButton();
  } catch {
    if(request!==musicRequest)return;
    musicWanted=false;
    musicEnabled = false;
    updateMusicButton();
    status.textContent = "音乐暂时未能开启，祝福仍会照常送达";
    document.getElementById('workshop-status').textContent='音乐暂时未能开启，点击音符可重试';
  }
}

function layout() {
  if (experience.hidden) return;
  const { width, height } = stage.getBoundingClientRect();
  // 卡片略收窄，让爱心的内圈更宽，避免中间被厚厚一圈卡片挤住。
  cardWidth = width < 580 ? Math.max(84, Math.min(116, width * .27)) : Math.min(184, Math.max(144, width * .125));
  cardHeight = Math.round(cardWidth * .62);
  stage.style.setProperty("--card-width", `${cardWidth}px`);
  stage.style.setProperty("--card-height", `${cardHeight}px`);
  positions = heartPoints(CARD_COUNT, width, height, cardWidth, cardHeight);
  nodes.forEach((node, index) => positionCard(node, index));
  cardInteraction?.relayout();
}

function positionCard(node, index) {
  const offset=cardInteraction?.offsetFor(node)||{x:0,y:0};
  node.style.left = `${positions[index][0] - cardWidth/2+offset.x}px`;
  node.style.top = `${positions[index][1] - cardHeight/2+offset.y}px`;
}

function createCard(index) {
  const node = document.createElement("article");
  node.className = "wish-card";
  const palette = palettes[index % palettes.length];
  ["--paper-top", "--paper-bottom", "--accent"].forEach((property, i) => node.style.setProperty(property, palette[i]));
  node.style.zIndex = index + 1;
  node.innerHTML = '<div class="card-header"><span class="card-heart" aria-hidden="true">♡</span><span class="card-label">生日快乐</span><button class="card-close" type="button" aria-label="收起这张祝福卡片">×</button></div><p class="card-message"></p><span class="card-footer" aria-hidden="true">HAPPY BIRTHDAY</span>';
  const message = cardMessages[index];
  node.querySelector(".card-message").textContent = message;
  node.classList.toggle('personal-long',Array.from(message).length>19);
  node.title=message;
  cardInteraction?.register(node,index);
  positionCard(node, index);
  cards.append(node);
  nodes.push(node);
  // 先绘制初始帧，让每张新卡片轻轻出现。
  const current = generation;
  requestAnimationFrame(() => { if (current === generation && active) node.classList.add("visible"); });
}

function replay() {
  if (!recipient) return;
  cakeNavigation++;
  cake?.pause();
  cakeScreen.hidden = true;
  cakeEntry.hidden = true;
  cancelAnimationFrame(frame);
  clearTimeout(heartbeatTimer);
  cardInteraction?.reset();cardInteraction?.setReady(false);
  cards.classList.remove("beating");
  generation++;
  active = true;
  document.querySelector(".page-header").inert = false;
  document.querySelector(".page-header").hidden = false;
  experience.inert = false;
  endScreen.hidden = true;
  experience.hidden = false;
  controls.hidden = false;
  cards.replaceChildren();
  nodes = [];
  status.textContent = `${recipient.name}，把每一份美好，慢慢送给你`;
  layout();
  let started = null;
  function tick(now) {
    if (!active) return;
    started ??= now;
    const progress = Math.min(1, (now-started)/DURATION_MS);
    const target = Math.min(CARD_COUNT, Math.floor(progress*(CARD_COUNT-1))+1);
    while (nodes.length < target) createCard(nodes.length);
    if (progress < 1) frame = requestAnimationFrame(tick);
    else {
      status.textContent = `64 份小小的心意，都送给${recipient.name}的${recipient.birthdayAge}岁生日`;
      const current = generation;
      // 等最后一张卡片的入场过渡完成，再启动整体心跳。
      heartbeatTimer = setTimeout(() => {
        if (active && current === generation) {
          cards.classList.add("beating");
          cardInteraction?.setReady(true);
          status.textContent=`${recipient.name}，把卡片拖出来，点开读一读这份祝福 ♡`;
          cakeEntry.hidden = false;
        }
      }, 260);
    }
  }
  frame = requestAnimationFrame(tick);
}

function exit() {
  cardInteraction?.reset();cardInteraction?.setReady(false);
  cakeNavigation++;
  cake?.dispose();
  cake = null;
  cakeScreen.hidden = true;
  cakeEntry.disabled = false;
  cakeEntry.hidden = true;
  cancelAnimationFrame(frame);
  clearTimeout(heartbeatTimer);
  cards.classList.remove("beating");
  generation++;
  active = false;
  setMusic(false,true);
  cards.replaceChildren();
  nodes = [];
  experience.hidden = true;
  controls.hidden = true;
  endScreen.hidden = false;
  document.getElementById("restart").focus({ preventScroll: true });
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

async function enterCake() {
  if (!recipient || cakeEntry.disabled || cakeEntry.hidden || !active) return;
  if (musicPreference !== false && !musicWanted) void setMusic(true);
  const navigation = ++cakeNavigation;
  cakeEntry.disabled = true;
  experience.hidden = true;
  document.querySelector(".page-header").hidden = true;
  controls.hidden = true;
  cards.classList.remove("beating");
  cakeScreen.hidden = false;
  document.getElementById("back-heart").focus({ preventScroll: true });
  try {
    if (!cake) {
      document.getElementById("workshop-status").textContent = "正在把星光，变成你的蛋糕…";
      const { createWorkshop: createCake } = await import("./workshop.js?v=11");
      if (navigation !== cakeNavigation) return;
      const created = await createCake(document.getElementById("workshop-canvas"));
      if (navigation !== cakeNavigation) { created.dispose(); return; }
      cake = created;
    }
    cake.resume();
  } catch (error) {
    if (navigation === cakeNavigation) {
      document.getElementById("workshop-status").textContent = "蛋糕暂时未能加载，请返回爱心后重试（请使用本地网页地址）";
      console.error("Cake initialization failed:", error);
    }
  } finally {
    if (navigation === cakeNavigation) cakeEntry.disabled = false;
  }
}

function backToHeart() {
  cakeNavigation++;
  cake?.pause();
  cakeScreen.hidden = true;
  cakeEntry.disabled = false;
  experience.hidden = false;
  document.querySelector(".page-header").hidden = false;
  controls.hidden = false;
  cards.classList.add("beating");
  layout();
  cakeEntry.focus({ preventScroll: true });
}

document.getElementById("replay").addEventListener("click", replay);
document.getElementById("restart").addEventListener("click", replay);
document.getElementById("exit").addEventListener("click", exit);
cakeEntry.addEventListener("click", enterCake);
document.getElementById("back-heart").addEventListener("click", backToHeart);
document.getElementById("cake-exit").addEventListener("click", exit);
function toggleMusic() {
  musicPreference = !musicWanted;
  void setMusic(musicPreference);
}
document.getElementById("music").addEventListener("click", toggleMusic);
document.getElementById('cake-music').addEventListener('click', toggleMusic);
const musicReadingObserver=new MutationObserver(()=>{if(musicWanted&&musicEnabled)fadeMusicTo(musicVolume(),600);});
['card-reader','wish-letter-dialog'].forEach(id=>musicReadingObserver.observe(document.getElementById(id),{attributes:true,attributeFilter:['open']}));
window.addEventListener('pagehide',()=>setMusic(false,true));
document.getElementById("fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { status.textContent = "当前浏览器未开启全屏，仍可正常观看祝福"; }
});
document.addEventListener("fullscreenchange", () => {
  document.getElementById("fullscreen-label").textContent = document.fullscreenElement ? "还原" : "全屏";
});
document.addEventListener("keydown", event => {
  if (!countdown.hidden || document.querySelector('dialog[open]')) return;
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.matches("input, textarea, select")) return;
  if (event.key.toLowerCase() === "r" && recipient && cakeScreen.hidden) replay();
  if (event.key === "Escape" && active) {
    if (!cakeScreen.hidden) backToHeart(); else exit();
  }
});
new ResizeObserver(layout).observe(stage);
updateMusicButton();
Promise.all([initializeBirthday(), playCountdown()]).then(() => {
  replay();
  countdown.classList.add("is-leaving");
  setTimeout(() => { countdown.hidden = true; }, 290);
}).catch(error => {
  countdown.hidden = true;
  experience.hidden = false;
  experience.inert = false;
  status.textContent = '祝福暂时没有加载成功，请刷新页面。';
  console.error(error);
});

async function playCountdown() {
  const digit = document.getElementById("countdown-digit");
  const sparks = document.getElementById("countdown-sparks");
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const value of [3, 2, 1]) {
    digit.textContent = digit.dataset.digit = String(value);
    if (!reduceMotion) {
      const particles = Array.from({ length: 30 }, (_, i) => {
        const spark = document.createElement('span');
        spark.style.setProperty('--angle', `${i * 12 + ((i * 17 + value * 13) % 11)}deg`);
        spark.style.setProperty('--reach', `${24 + (i * 13 % 24)}vmin`);
        spark.style.setProperty('--size', `${2 + (i % 4) * 1.25}px`);
        spark.style.setProperty('--delay', `${(i % 6) * 22}ms`);
        return spark;
      });
      sparks.replaceChildren(...particles);
      digit.animate?.([
        { transform: 'scale(.87)', opacity: .55 },
        { transform: 'scale(1.045)', opacity: 1, offset: .45 },
        { transform: 'scale(1)', opacity: 1 }
      ], { duration: 420, easing: 'cubic-bezier(.17,.67,.29,1)' });
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}

async function initializeBirthday() {
  const [profile, interaction, writing] = await Promise.all([
    import('./birthday-profile.js?v=3'),
    import('./heart-cards.js?v=1'),
    import('./birthday-messages.js?v=2')
  ]);
  // This is a keepsake for the 26th birthday; no full birth date is published.
  recipient = Object.freeze({ name: '萍', birthdayAge: 26, celebrationYear: 2026 });
  profile.setRecipient(recipient);
  cardMessages = writing.cardMessages;
  cardInteraction = interaction.createCardInteraction({
    cards, stage, getNodes: () => nodes, getPositions: () => positions,
    getCardSize: () => ({width: cardWidth, height: cardHeight}),
    position: positionCard, onStatus: text => { status.textContent = text; }
  });
  document.getElementById('recipient-greeting').textContent = '写给萍';
  document.getElementById('recipient-heart-note').textContent = '愿你喜欢的日子，慢慢多起来。';
  document.getElementById('cake-recipient-line').textContent = '给萍的二十六岁';
}
