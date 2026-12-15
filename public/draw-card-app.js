import './rarity-sliders.js';

const rarities = 'C U R RR RRR PR TR SR HR UR 無標記 K A AR SAR S SSR ACE'.split(' ');

const effects = {
  R:'ice', TR:'ice', K:'ice',
  RR:'arc', RRR:'arc', PR:'arc',
  AR:'prism', SR:'prism', S:'prism', ACE:'prism',
  UR:'gold', HR:'gold', SSR:'gold', SAR:'aurora'
};

class DrawCardApp extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({mode:'open'});
    root.innerHTML = `
      <link rel="stylesheet" href="stage.css">
      <main>
        <header><strong>✦　抽卡練習所</strong><a href="https://blog.walle4561.com/" target="_blank" rel="noopener">Blog ↗</a><button id="settings" aria-expanded="false">⚙ 機率設定</button></header>
        <div id="panel" hidden>
          <button id="random" disabled>隨機機率</button>
          <button id="clear" disabled>清除機率</button>
          <rarity-sliders></rarity-sliders>
        </div>
        <section>
          <small>✦　 CARD DRAW　 ✦</small>
          <h1>寶可夢<span>抽卡</span></h1>
          <div class="stage">
            <div class="orbit"></div>
            <div class="burst" aria-hidden="true"></div>
            <div class="deck" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="cards"></div>
          </div>
          <p role="status">正在準備卡池…</p>
          <div class="actions">
            <button disabled data-count="1">單抽 <b>×1</b></button>
            <button disabled data-count="10">十連抽 <b>×10</b></button>
          </div>
          <button id="revealAll" hidden>一鍵全開</button>
          <div class="collection" aria-label="已收下的卡片"></div>
        </section>

      </main>
      <footer>本網站為個人開發的非官方抽卡模擬器，僅供技術研究及娛樂用途，與 Pokémon 官方無任何合作或授權關係。所有寶可夢相關圖片、商標及智慧財產權均歸原權利人所有。</footer>`;
    const find = selector => root.querySelector(selector);
    this.status = find('p');
    this.cards = find('.cards');
    this.deck = find('.deck');
    this.collection = find('.collection');
    this.actions = find('.actions');
    this.revealAll = find('#revealAll');
    this.revealAll.onclick = () => {
      if (this.busy) return;
      delete this.stage.dataset.effect;
      this.burst.replaceChildren();
      for (const card of this.cards.children) this.collect(card,true);
      this.cards.replaceChildren();
      this.finishDraw();
    };
    this.status.setAttribute('aria-live','polite');
    this.sliders = find('rarity-sliders');
    this.weights = rarities.map((name,index) => ({name,id:index+1,prob:0}));
    this.sliders.addEventListener('rarity-updated', e => this.weights = e.detail);
    find('#settings').onclick = () => {
      const panel = find('#panel');
      panel.hidden = !panel.hidden;
      find('#settings').setAttribute('aria-expanded',String(!panel.hidden));
    };
    find('#random').onclick = () => this.reset(true);
    find('#clear').onclick = () => this.reset(false);
    root.querySelectorAll('[data-count]').forEach(btn => {
      btn.onclick = () => this.draw(Number(btn.dataset.count));
    });
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const stage = find('.stage');
    this.stage = stage;
    this.burst = find('.burst');
    stage.onpointermove = e => {
      if (e.pointerType !== 'mouse' || this.deck.hidden) return;
      const rect = stage.getBoundingClientRect();
      this.deck.style.transform = `rotateY(${24*((e.clientX-rect.left)/rect.width-.5)}deg) rotateX(${16*(.5-(e.clientY-rect.top)/rect.height)}deg)`;
    };
    stage.onpointerleave = () => this.deck.style.transform = '';
  }

  async connectedCallback() {
    try {
      const res = await fetch('./pokemon_cards.json');
      if (!res.ok) throw Error(res.statusText);
      this.data = await res.json();
      this.reset(true);
      this.shadowRoot.querySelectorAll('button').forEach(btn => btn.disabled = false);
      this.status.textContent = '選擇抽卡次數，十連抽保證不重複';
    } catch (err) {
      console.error(err);
      this.status.textContent = '卡池載入失敗，請重新整理頁面';
    }
  }

  reset(random) {
    const eligible = this.weights.filter(r => this.data[r.name]?.length >= 10);
    const cuts = eligible.slice(1).map(() => Math.floor(Math.random()*101));
    cuts.push(0,100);
    cuts.sort((a,b) => a-b);
    this.weights.forEach(r => r.prob = 0);
    if (random) eligible.forEach((r,i) => r.prob = cuts[i+1]-cuts[i]);
    this.sliders.setRarities(this.weights);
  }

  draw(count) {
    const pools = this.weights.filter(r => r.prob > 0).map(r => ({...r, urls:this.data[r.name] || []}));
    const used = new Set();
    const results = [];
    while (results.length < count) {
      const available = pools.filter(p => p.urls.some(url => !used.has(url)));
      if (!available.length) {
        this.status.textContent = '可抽卡片不足，請調整下方機率設定';
        return;
      }
      let roll = Math.random()*available.reduce((sum,p) => sum+Number(p.prob),0);
      const pool = available.find(p => (roll -= p.prob) < 0);
      const urls = pool.urls.filter(url => !used.has(url));
      const url = urls[Math.floor(Math.random()*urls.length)];
      used.add(url);
      results.push(this.makeCard(pool.name,url,results.length));
    }
    this.stage.hidden = false;
    this.deck.hidden = true;
    this.actions.hidden = true;
    this.collection.classList.remove('complete');
    this.collection.replaceChildren();
    this.revealAll.hidden = count === 1;
    this.cards.replaceChildren(...results);
    this.total = count;
    this.prepareTop();
  }

  prepareTop() {
    const top = this.cards.firstElementChild;
    Array.from(this.cards.children).forEach((card,i) => {
      card.style.setProperty('--depth',i);
      card.style.zIndex = this.total-i;
      card.disabled = i !== 0;
    });
    top.focus({preventScroll:true});
    this.status.textContent = `第 ${this.total-this.cards.childElementCount+1} / ${this.total} 張　↑ 上滑或點擊抽牌`;
  }

  collect(card,animate = false) {
    const face = card.querySelector('.front').cloneNode(true);
    const name = face.querySelector('b').textContent;
    face.setAttribute('aria-label',name);
    if (effects[name]) face.dataset.effect = effects[name];
    if (animate) {
      face.classList.add('reveal');
      face.style.animationDelay = `${this.collection.childElementCount*65}ms`;
    }
    this.collection.append(face);
  }

  finishDraw() {
    this.revealAll.hidden = true;
    this.collection.classList.add('complete');
    this.stage.hidden = true;
    this.actions.hidden = false;
    this.status.textContent = `已收下 ${this.total} 張卡片`;
    this.actions.firstElementChild.focus({preventScroll:true});
  }

  async advance(card,name) {
    if (this.busy || card.disabled) return;
    this.busy = true;
    this.revealAll.disabled = true;
    const opening = !card.classList.contains('open');
    const start = card.style.transform || 'none';
    card.style.transform = '';
    const frames = opening ? [
      {transform:start},
      {transform:'translateY(-34%) rotate(-7deg) rotateY(-30deg) scale(1.06)',offset:.35},
      {transform:'translateY(-23%) rotateY(-96deg) scale(1.16)',offset:.61},
      {transform:'translateY(-4%) rotateY(-180deg) scale(1.08)'}
    ] : [
      {transform:'translateY(-4%) rotateY(-180deg) scale(1.08)'},
      {transform:'translate(24%,55%) rotate(12deg) rotateY(-180deg) scale(.22)',opacity:0}
    ];
    this.status.textContent = opening ? '抽牌中…' : '收牌中…';
    if (!opening) {
      delete this.stage.dataset.effect;
      this.burst.replaceChildren();
    }
    const motion = card.animate(frames, {
      duration:this.reduced.matches ? 0 : opening ? 1250 : 460,
      easing:'cubic-bezier(.25,.55,.32,1)',fill:'forwards'
    });
    if (opening && effects[name]) {
      // Synchronize the burst to the flip, including after a background tab resumes.
      const reveal = () => {
        if (motion.playState === 'running' && motion.currentTime < 575) {
          requestAnimationFrame(reveal);
          return;
        }
        if (!card.isConnected || motion.playState === 'idle') return;
        this.stage.dataset.effect = effects[name];
        const count = {ice:6,arc:10,prism:16,gold:24,aurora:32}[effects[name]];
        if (this.reduced.matches) return;
        for (let i=0; i<count; i++) {
          const spark = document.createElement('span');
          spark.textContent = i%3 ? '✦' : '✧';
          spark.style.setProperty('--angle',`${360*i/count}deg`);
          spark.style.setProperty('--delay',`${(i%5)*55}ms`);
          this.burst.append(spark);
        }
      };
      reveal();
    }
    await motion.finished;
    if (opening) {
      card.classList.add('open');
      card.setAttribute('aria-label',`${name}，點擊收下`);
      this.status.textContent = `✦ ${name}　點擊收下${this.cards.childElementCount > 1 ? '，繼續下一張' : ''}`;
    } else {
      this.collect(card);
      card.remove();
      if (this.cards.childElementCount) this.prepareTop();
      else this.finishDraw();
    }
    motion.cancel();
    this.busy = false;
    this.revealAll.disabled = false;
  }

  makeCard(name,url,index) {
    const card = document.createElement('button');
    card.className = 'card';
    card.type = 'button';
    card.setAttribute('aria-label',`翻開第 ${index+1} 張卡`);
    card.innerHTML = `<span class="inner"><span class="back"></span><span class="front"><img alt=""><b>${name}</b></span></span>`;
    const img = card.querySelector('img');
    img.onerror = () => img.replaceWith('圖片載入失敗');
    img.src = url;
    img.draggable = false;
    let origin, lift = 0;
    card.onpointerdown = e => {
      if (this.busy || card.disabled || !e.isPrimary || e.button !== 0 || card.classList.contains('open')) return;
      origin = e.clientY;
      lift = 0;
      card.setPointerCapture(e.pointerId);
    };
    card.onpointermove = e => {
      if (origin == null || !e.isPrimary) return;
      lift = Math.min(card.offsetHeight*.32,Math.max(0,origin-e.clientY));
      card.style.transform = `translateY(-${lift}px) rotate(${-lift/14}deg) rotateY(${-lift/5}deg)`;
    };
    card.onpointercancel = () => {
      origin = null;
      card.style.transform = '';
    };
    let dragged = false;
    card.onpointerup = e => {
      if (origin == null || !e.isPrimary) return;
      origin = null;
      dragged = lift >= 8;
      if (lift >= 30) this.advance(card,name);
      else card.style.transform = '';
    };
    card.onclick = e => {
      if (!e.detail || !dragged) this.advance(card,name);
      dragged = false;
    };
    return card;
  }
}
customElements.define('draw-card-app',DrawCardApp);
