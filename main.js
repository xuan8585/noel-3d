const $ = (id) => document.getElementById(id);

function show(sceneId){
  ["sceneStart","sceneTree","sceneCard","sceneFinal"].forEach(s => $(s).classList.remove("active"));
  $(sceneId).classList.add("active");
}

/* ===========
  Bạn thêm ảnh trong assets thì liệt kê vào đây
=========== */
const ASSET_IMAGES = [
  "santa.png",
  "snowman.png",
  "1.jpg",
  "2.jpg",
  "3.jpg",
  "4.jpg",
  "5.jpg",
];

startBgFx();

$("btnStart").addEventListener("click", async () => {
  const bgm = $("bgm");
  try{
    bgm.volume = 0.75;
    await bgm.play();
  }catch(e){
    console.log("Music blocked:", e);
  }

  show("sceneTree");
  startTreeSVGAndFx(() => {
    setTimeout(() => {
      show("sceneCard");
      startCardSnow();
      startRain3D("rainTextLayerCard", { slow: 0.95, includeImages:false });

      setupDragRotateWorld("worldCard", { keepOnRelease:true, initialRotX: 0, initialRotY: 0 });

      setupCardHoverFirework(true, () => {
        setTimeout(() => {
          show("sceneFinal");
          startFinalSnowMore();
          startFinalFireworks();

          // FINAL: chữ bình thường, nhưng thành NHIỀU LỚP Z (depth)
          startRain3D("rainTextLayerFinal", {
            slow: 0.42,            // rơi chậm
            includeImages:true,
            images: ASSET_IMAGES,
            depthMode: "layers"    // <<< lớp 3D đúng ý bạn
          });

          // world final: không ép tilt “nằm xuống”, chỉ cho góc nhìn đẹp sẵn chút
          setupDragRotateWorld("worldFinal", {
            keepOnRelease:true,
            initialRotX: 10,
            initialRotY: -18
          });

        }, 900);
      });

    }, 450);
  });
});


/* =======================
   TREE: SVG vẽ liền 1 nét + pháo bông canvas
======================= */
function startTreeSVGAndFx(done){
  // SVG stroke-dash để vẽ liền
  const path = document.querySelector("#treePath");
  const base = document.querySelector("#treeBase");
  const star = document.querySelector("#treeStar");

  const L = path.getTotalLength();
  const Lb = base.getTotalLength();

  path.style.strokeDasharray = `${L}`;
  path.style.strokeDashoffset = `${L}`;

  base.style.strokeDasharray = `${Lb}`;
  base.style.strokeDashoffset = `${Lb}`;

  star.style.opacity = "0";

  // Canvas pháo bông
  startTreeFireworksCanvas();

  let t0 = performance.now();
  const D = 5400;   // thời gian vẽ cây (ms) -> CHẬM và mượt hơn
  const Db = 1100;  // vẽ chân đế

  function easeOutCubic(x){ return 1 - Math.pow(1-x, 3); }

  function loop(now){
    const dt = now - t0;
    const p = Math.min(1, dt / D);
    const pe = easeOutCubic(p);

    path.style.strokeDashoffset = `${(1 - pe) * L}`;
    $("barFill").style.width = (pe*100).toFixed(0) + "%";
    $("barPct").textContent = (pe*100).toFixed(0) + "%";

    // vẽ base khi cây gần xong
    if(p > 0.72){
      const pb = Math.min(1, (p - 0.72) / 0.28);
      base.style.strokeDashoffset = `${(1 - easeOutCubic(pb)) * Lb}`;
    }

    // sao hiện dần cuối
    if(p > 0.86){
      const ps = Math.min(1, (p - 0.86) / 0.14);
      star.style.opacity = (ps).toFixed(2);
    }

    if(p < 1){
      requestAnimationFrame(loop);
    }else{
      // bùng nổ cuối
      triggerTreeFinalBurst();
      setTimeout(() => done && done(), 900);
    }
  }
  requestAnimationFrame(loop);
}


/* -----------------------
  TREE FIREWORK CANVAS
----------------------- */
let treeFxStarted = false;
let treeFxBurst = null;

function startTreeFireworksCanvas(){
  if(treeFxStarted) return;
  treeFxStarted = true;

  const canvas = $("treeCanvas");
  const ctx = canvas.getContext("2d");
  let w,h,dpr;

  function resize(){
    dpr = Math.max(1, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.floor(w*dpr);
    canvas.height = Math.floor(h*dpr);
    canvas.style.width = w+"px";
    canvas.style.height = h+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  resize();
  addEventListener("resize", resize, {passive:true});

  const parts = [];
  function burst(x,y,power=1){
    const n = Math.floor(24 + Math.random()*34*power);
    for(let i=0;i<n;i++){
      const a = Math.random()*Math.PI*2;
      const sp = (1.4 + Math.random()*4.2) * power;
      parts.push({
        x,y,
        vx: Math.cos(a)*sp,
        vy: Math.sin(a)*sp - 0.6,
        life: 55 + Math.random()*45,
        r: 1.1 + Math.random()*2.8,
        hue: Math.floor(Math.random()*360),
        g: 0.06 + Math.random()*0.06
      });
    }
  }

  // cho phép burst cuối
  treeFxBurst = (x,y,power)=>burst(x,y,power);

  let tick = 0;
  function loop(){
    ctx.clearRect(0,0,w,h);

    tick++;

    // lách tách nhẹ trong lúc vẽ
    if(tick % 18 === 0){
      burst(Math.random()*w, Math.random()*h*0.55 + 40, 0.85);
    }

    for(let i=parts.length-1;i>=0;i--){
      const p = parts[i];
      p.life -= 1;
      p.vy += p.g;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.986;
      p.vy *= 0.986;

      const a = Math.max(0, Math.min(1, p.life/90));
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle = `hsl(${p.hue}, 95%, 70%)`;
      ctx.fill();

      ctx.globalAlpha = a*0.20;
      ctx.beginPath();
      ctx.arc(p.x,p.y,p.r*3.3,0,Math.PI*2);
      ctx.fillStyle = `hsl(${p.hue}, 95%, 70%)`;
      ctx.fill();

      if(p.life <= 0) parts.splice(i,1);
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

function triggerTreeFinalBurst(){
  if(!treeFxBurst) return;

  // bùng nổ quanh tâm cây (ước lượng vị trí ở giữa màn hình)
  const cx = innerWidth * 0.5;
  const cy = innerHeight * 0.33;

  for(let k=0;k<10;k++){
    setTimeout(()=>{
      treeFxBurst(cx + (Math.random()*2-1)*180, cy + (Math.random()*2-1)*120, 1.6);
      treeFxBurst(cx + (Math.random()*2-1)*220, cy + 220 + (Math.random()*2-1)*90, 1.2);
    }, k*110);
  }
}


/* =======================
   CARD: open/close + chữ pháo bông
======================= */
function setupCardHoverFirework(autoOpen, onFinished){
  const card = $("card");
  const box  = $("typeText");

  const msg =
`Merry Christmas! 🎄✨
Chúc bạn một mùa Noel an lành,
nhiều niềm vui và thật nhiều may mắn.
Mọi điều tốt đẹp sẽ đến với bạn ❤️`;

  let running = false;
  let timers = [];

  function clearText(){
    timers.forEach(t => clearTimeout(t));
    timers = [];
    box.innerHTML = "";
    running = false;
  }

  function runText(){
    if(running) return;
    running = true;
    box.innerHTML = "";

    const chars = Array.from(msg);
    let delay = 0;

    for(const ch of chars){
      const t = setTimeout(() => {
        if(ch === "\n"){
          box.appendChild(document.createElement("br"));
          return;
        }
        const span = document.createElement("span");
        span.className = "fw";
        span.textContent = ch;

        const hue = Math.floor(Math.random()*360);
        span.style.color = `hsl(${hue}, 90%, 78%)`;

        box.appendChild(span);
      }, delay);

      timers.push(t);

      if(ch === "\n") delay += 240;
      else if(ch === " ") delay += 38;
      else delay += 56; // giãn chữ hơn
    }

    const tDone = setTimeout(() => {
      onFinished && onFinished();
    }, delay + 350);
    timers.push(tDone);
  }

  function openCard(){
    if(!card.classList.contains("open")){
      card.classList.add("open");
    }
    clearText();
    runText();
  }

  function closeCard(){
    if(card.classList.contains("open")){
      card.classList.remove("open");
      clearText();
    }
  }

  if(autoOpen){
    setTimeout(() => openCard(), 140);
  }

  const EDGE = 95;
  const CENTER_PAD = 95;

  function handleHover(e){
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if(x < 0 || y < 0 || x > rect.width || y > rect.height){
      closeCard(); return;
    }
    if(x <= EDGE || x >= rect.width - EDGE){
      closeCard(); return;
    }
    if(x >= CENTER_PAD && x <= rect.width - CENTER_PAD){
      openCard();
    }
  }

  window.addEventListener("mousemove", handleHover);

  card.addEventListener("click", () => {
    if(card.classList.contains("open")) closeCard();
    else openCard();
  });
}


/* =======================
   DRAG ROTATE WORLD
   - nhả chuột không tự trả về
======================= */
const rotateStarted = new Set();
function setupDragRotateWorld(worldId, opt={ keepOnRelease:true, initialRotX:0, initialRotY:0 }){
  if(rotateStarted.has(worldId)) return;
  rotateStarted.add(worldId);

  const world = $(worldId);

  let dragging = false;
  let startX = 0, startY = 0;
  let rotY = opt.initialRotY ?? 0;
  let rotX = opt.initialRotX ?? 0;
  let baseRotY = rotY, baseRotX = rotX;

  const clamp = (v,min,max)=>Math.max(min,Math.min(max,v));
  function apply(){
    world.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
  }
  apply();

  const isWorldActive = () => {
    const scene = worldId === "worldFinal" ? "sceneFinal" : "sceneCard";
    return $(scene).classList.contains("active");
  };

  window.addEventListener("mousedown", (e) => {
    if(!isWorldActive()) return;
    dragging = true;
    startX = e.clientX; startY = e.clientY;
    baseRotY = rotY; baseRotX = rotX;
    world.style.transition = "none";
  });

  window.addEventListener("mousemove", (e) => {
    if(!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    rotY = baseRotY + dx * 0.22;
    rotX = baseRotX - dy * 0.18;

    rotX = clamp(rotX, -85, 85);
    apply();
  });

  window.addEventListener("mouseup", () => {
    if(!dragging) return;
    dragging = false;
    world.style.transition = "transform 260ms ease";
    if(!opt.keepOnRelease){
      rotX = opt.initialRotX ?? 0;
      rotY = opt.initialRotY ?? 0;
      apply();
    }
  });

  // touch
  window.addEventListener("touchstart", (e) => {
    if(!isWorldActive()) return;
    const t = e.touches[0];
    dragging = true;
    startX = t.clientX; startY = t.clientY;
    baseRotY = rotY; baseRotX = rotX;
    world.style.transition = "none";
  }, {passive:true});

  window.addEventListener("touchmove", (e) => {
    if(!dragging) return;
    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;

    rotY = baseRotY + dx * 0.22;
    rotX = baseRotX - dy * 0.18;
    rotX = clamp(rotX, -85, 85);
    apply();
  }, {passive:true});

  window.addEventListener("touchend", () => {
    if(!dragging) return;
    dragging = false;
    world.style.transition = "transform 260ms ease";
    if(!opt.keepOnRelease){
      rotX = opt.initialRotX ?? 0;
      rotY = opt.initialRotY ?? 0;
      apply();
    }
  });
}


/* =======================
   RAIN 3D (FINAL đúng ý: nhiều lớp depth)
   - chữ KHÔNG “nằm xuống”
   - tạo nhiều lớp Z => xoay góc nào cũng thấy tầng
   - ảnh đứng thẳng, rơi chậm, không tự xoay
======================= */
const rainStarted = new Set();
function startRain3D(layerId, opt){
  if(rainStarted.has(layerId)) return;
  rainStarted.add(layerId);

  const layer = $(layerId);
  const phrases = [
    "Merry Christmas", "Giáng sinh an lành", "Noel vui vẻ", "🎄✨", "❤️",
    "Happy Holidays", "Chúc an lành", "Yêu thương", "May mắn", "Hạnh phúc"
  ];

  const slowMul = opt.slow ?? 1.0;
  const depthMode = opt.depthMode || "flat";

  // nhiều lớp sâu: gần -> xa (để xoay thấy tầng rõ)
  const Z_LAYERS = depthMode === "layers"
    ? [520, 440, 360, 300, 240, 180, 120, 60, 0, -60, -120, -180, -240, -300, -360, -440, -520]
    : [240, 160, 80, 0, -80, -160, -240];

  function depthScale(z){
    const t = (z + 520) / 1040; // 0..1
    // gần (t lớn) => to hơn
    return 0.55 + t * 1.35;
  }

  function depthOpacity(z){
    const t = (z + 520) / 1040;
    return 0.18 + t * 0.82;
  }

  function pickHue(){
    return Math.floor(Math.random()*360);
  }

  const items = [];
  const COUNT = opt.includeImages ? 70 : 24;

  function spawn(isImage=false){
    const z = Z_LAYERS[Math.floor(Math.random()*Z_LAYERS.length)];
    const scale = depthScale(z);
    const baseOpacity = depthOpacity(z);

    const x = Math.random() * (innerWidth - 260) + 40;
    const y = -140 - Math.random()*innerHeight;

    // rơi chậm hơn + lớp gần hơi nhanh hơn tí
    const t = (z + 520) / 1040;
    const speed = (0.28 + Math.random()*0.55) * slowMul * (0.55 + t*0.75);

    let el;
    if(isImage){
      el = document.createElement("img");
      el.className = "rainImg";

      const list = (opt.images && opt.images.length) ? opt.images : [];
      if(list.length){
        const name = list[Math.floor(Math.random()*list.length)];
        el.src = `assets/${name}`;
      }

      const size = (28 + Math.random()*80) * scale;
      el.style.width = size + "px";
      el.style.height = "auto";
      el.style.opacity = (baseOpacity * 0.95).toFixed(2);

      // ẢNH KHÔNG tự xoay — chỉ translate/scale (xoay chỉ do world)
      el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) scale(${scale})`;

      layer.appendChild(el);
      items.push({ el, x, y, z, scale, speed, isImage:true });
      return;
    }

    el = document.createElement("div");
    el.className = "rainWord";
    el.textContent = phrases[Math.floor(Math.random()*phrases.length)];

    const fontSize = (16 + Math.random()*26) * scale;
    el.style.fontSize = fontSize + "px";
    el.style.opacity = baseOpacity.toFixed(2);
    el.style.color = `hsl(${pickHue()}, 90%, 86%)`;

    // chữ bình thường
    el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) scale(${scale})`;

    layer.appendChild(el);
    items.push({ el, x, y, z, scale, speed, isImage:false });
  }

  for(let i=0;i<COUNT;i++){
    if(opt.includeImages && Math.random() < 0.34) spawn(true);
    else spawn(false);
  }

  function resetItem(it){
    it.z = Z_LAYERS[Math.floor(Math.random()*Z_LAYERS.length)];
    it.scale = depthScale(it.z);

    const baseOpacity = depthOpacity(it.z);
    it.x = Math.random() * (innerWidth - 260) + 40;
    it.y = -160 - Math.random()*420;

    const t = (it.z + 520) / 1040;
    it.speed = (0.28 + Math.random()*0.55) * slowMul * (0.55 + t*0.75);

    if(it.isImage){
      const size = (28 + Math.random()*80) * it.scale;
      it.el.style.width = size + "px";
      it.el.style.opacity = (baseOpacity * 0.95).toFixed(2);

      const list = (opt.images && opt.images.length) ? opt.images : [];
      if(list.length){
        const name = list[Math.floor(Math.random()*list.length)];
        it.el.src = `assets/${name}`;
      }
    }else{
      it.el.textContent = phrases[Math.floor(Math.random()*phrases.length)];
      it.el.style.fontSize = ((16 + Math.random()*26) * it.scale) + "px";
      it.el.style.opacity = baseOpacity.toFixed(2);
      it.el.style.color = `hsl(${pickHue()}, 90%, 86%)`;
    }
  }

  function loop(){
    for(const it of items){
      it.y += it.speed * 2.0;
      it.el.style.transform = `translate3d(${it.x}px, ${it.y}px, ${it.z}px) scale(${it.scale})`;

      if(it.y > innerHeight + 260){
        resetItem(it);
      }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}


/* =======================
   FINAL FIREWORKS
======================= */
let finalFxStarted = false;
function startFinalFireworks(){
  if(finalFxStarted) return;
  finalFxStarted = true;

  const canvas = $("finalFx");
  const ctx = canvas.getContext("2d");
  let w,h,dpr;

  function resize(){
    dpr = Math.max(1, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.floor(w*dpr);
    canvas.height = Math.floor(h*dpr);
    canvas.style.width = w+"px";
    canvas.style.height = h+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  resize();
  addEventListener("resize", resize, {passive:true});

  const parts = [];
  function burst(x,y,power=1){
    const n = Math.floor(34 + Math.random()*40*power);
    for(let i=0;i<n;i++){
      const a = Math.random()*Math.PI*2;
      const sp = (1.6 + Math.random()*4.8) * power;
      parts.push({
        x,y,
        vx: Math.cos(a)*sp,
        vy: Math.sin(a)*sp - 0.7,
        life: 60 + Math.random()*40,
        r: 1.2 + Math.random()*3.2,
        hue: Math.floor(Math.random()*360),
        g: 0.06 + Math.random()*0.06
      });
    }
  }

  let tick = 0;
  function loop(){
    ctx.clearRect(0,0,w,h);

    tick++;
    if(tick % 16 === 0){
      burst(Math.random()*w, Math.random()*h*0.55 + 40, 1.0);
    }
    if(tick % 85 === 0){
      burst(w*0.5 + (Math.random()*2-1)*180, h*0.26 + (Math.random()*2-1)*90, 1.9);
    }

    for(let i=parts.length-1;i>=0;i--){
      const p = parts[i];
      p.life -= 1;
      p.vy += p.g;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.985;
      p.vy *= 0.985;

      const a = Math.max(0, Math.min(1, p.life/90));
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle = `hsl(${p.hue}, 95%, 70%)`;
      ctx.fill();

      ctx.globalAlpha = a*0.22;
      ctx.beginPath();
      ctx.arc(p.x,p.y,p.r*3.4,0,Math.PI*2);
      ctx.fillStyle = `hsl(${p.hue}, 95%, 70%)`;
      ctx.fill();

      if(p.life <= 0) parts.splice(i,1);
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}


/* =======================
   SNOW / BG FX (đẹp + sống động hơn)
======================= */
function startBgFx(){
  const canvas = $("bgFx");
  const ctx = canvas.getContext("2d");
  let w,h,dpr;

  function resize(){
    dpr = Math.max(1, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.floor(w*dpr);
    canvas.height = Math.floor(h*dpr);
    canvas.style.width = w+"px";
    canvas.style.height = h+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  resize();
  addEventListener("resize", resize, {passive:true});

  const snow = Array.from({length: 240}, () => ({
    x: Math.random()*w, y: Math.random()*h,
    r: 0.7 + Math.random()*2.4,
    vy: 0.35 + Math.random()*1.35,
    vx: -0.35 + Math.random()*0.7,
    a: Math.random()*Math.PI*2
  }));

  const bokeh = Array.from({length: 28}, () => ({
    x: Math.random()*w, y: Math.random()*h,
    r: 40 + Math.random()*120,
    vx: -0.08 + Math.random()*0.16,
    vy: -0.06 + Math.random()*0.12,
    a: 0.06 + Math.random()*0.12
  }));

  function loop(ms){
    const t = ms*0.001;

    // nền gradient động nhẹ
    const gx = 0.5 + 0.22*Math.sin(t*0.35);
    const gy = 0.25 + 0.18*Math.cos(t*0.28);
    const grd = ctx.createRadialGradient(w*gx, h*gy, 30, w*0.5, h*0.4, Math.max(w,h));
    grd.addColorStop(0, "#d11425");
    grd.addColorStop(0.55, "#6b0716");
    grd.addColorStop(1, "#1b0108");
    ctx.fillStyle = grd;
    ctx.fillRect(0,0,w,h);

    // bokeh
    for(const b of bokeh){
      b.x += b.vx; b.y += b.vy;
      if(b.x < -200) b.x = w+200;
      if(b.x > w+200) b.x = -200;
      if(b.y < -200) b.y = h+200;
      if(b.y > h+200) b.y = -200;

      ctx.globalAlpha = b.a;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r*(0.85+0.15*Math.sin(t*0.9)), 0, Math.PI*2);
      ctx.fillStyle = "rgba(255,211,106,1)";
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // tuyết
    for(const s of snow){
      s.a += 0.012;
      s.y += s.vy;
      s.x += s.vx + Math.sin(s.a)*0.45;

      if(s.y > h + 10){ s.y = -10; s.x = Math.random()*w; }
      if(s.x < -10) s.x = w + 10;
      if(s.x > w + 10) s.x = -10;

      ctx.globalAlpha = 0.18 + 0.55*(0.5+0.5*Math.sin(s.a));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI*2);
      ctx.fillStyle = "#fff";
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

let cardSnowStarted = false;
function startCardSnow(){
  if(cardSnowStarted) return;
  cardSnowStarted = true;

  const canvas = $("cardSnow");
  const ctx = canvas.getContext("2d");
  let w,h,dpr;

  function resize(){
    dpr = Math.max(1, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.floor(w*dpr);
    canvas.height = Math.floor(h*dpr);
    canvas.style.width = w+"px";
    canvas.style.height = h+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  resize();
  addEventListener("resize", resize, {passive:true});

  const snow = Array.from({length: 340}, () => ({
    x: Math.random()*w, y: Math.random()*h,
    r: 1.1 + Math.random()*3.6,
    vy: 0.6 + Math.random()*1.9,
    vx: -0.45 + Math.random()*0.9,
    a: Math.random()*Math.PI*2
  }));

  function loop(){
    ctx.clearRect(0,0,w,h);
    for(const s of snow){
      s.a += 0.012;
      s.y += s.vy;
      s.x += s.vx + Math.sin(s.a)*0.45;

      if(s.y > h + 12){ s.y = -12; s.x = Math.random()*w; }
      if(s.x < -12) s.x = w + 12;
      if(s.x > w + 12) s.x = -12;

      ctx.globalAlpha = 0.22 + 0.60*(0.5+0.5*Math.sin(s.a));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI*2);
      ctx.fillStyle = "#fff";
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

let finalSnowStarted = false;
function startFinalSnowMore(){
  if(finalSnowStarted) return;
  finalSnowStarted = true;

  const canvas = $("finalSnow");
  const ctx = canvas.getContext("2d");
  let w,h,dpr;

  function resize(){
    dpr = Math.max(1, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.floor(w*dpr);
    canvas.height = Math.floor(h*dpr);
    canvas.style.width = w+"px";
    canvas.style.height = h+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  resize();
  addEventListener("resize", resize, {passive:true});

  const snow = Array.from({length: 640}, () => ({
    x: Math.random()*w, y: Math.random()*h,
    r: 0.8 + Math.random()*4.2,
    vy: 0.32 + Math.random()*1.5,
    vx: -0.35 + Math.random()*0.7,
    a: Math.random()*Math.PI*2
  }));

  function loop(){
    ctx.clearRect(0,0,w,h);
    for(const s of snow){
      s.a += 0.012;
      s.y += s.vy;
      s.x += s.vx + Math.sin(s.a)*0.55;

      if(s.y > h + 16){ s.y = -16; s.x = Math.random()*w; }
      if(s.x < -16) s.x = w + 16;
      if(s.x > w + 16) s.x = -16;

      ctx.globalAlpha = 0.18 + 0.72*(0.5+0.5*Math.sin(s.a));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI*2);
      ctx.fillStyle = "#fff";
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
