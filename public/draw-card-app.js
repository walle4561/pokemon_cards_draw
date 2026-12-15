import './rarity-sliders.js';

const rarities = 'C U R RR RRR PR TR SR HR UR 無標記 K A AR SAR S SSR ACE'.split(' ');

class DrawCardApp extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({mode:'open'});
    root.innerHTML = `
      <link rel="stylesheet" href="stage.css">
      <main>
        <header><strong>✦　抽卡練習所</strong><a href="https://blog.walle4561.com/" target="_blank" rel="noopener">作者部落格 ↗</a></header>
        <section>
          <small>✦　 CARD DRAW　 ✦</small>
          <h1>寶可夢<span>抽卡</span></h1>
          <div class="stage">
            <div class="orbit"></div>
            <div class="deck" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="cards"></div>
          </div>
          <p role="status">正在準備卡池…</p>
          <div class="actions">
            <button disabled data-count="1">單抽 <b>×1</b></button>
            <button disabled data-count="10">十連抽 <b>×10</b></button>
          </div>
          <button class="reveal" hidden>全部翻開</button>
        </section>
        <details>
          <summary>抽卡機率設定</summary>
          <button id="random" disabled>隨機機率</button>
          <button id="clear" disabled>清除機率</button>
          <rarity-sliders></rarity-sliders>
        </details>
      </main>`;
    const find = selector => root.querySelector(selector);
    this.status = find('p');
    this.cards = find('.cards');
    this.deck = find('.deck');
    this.reveal = find('.reveal');
    this.sliders = find('rarity-sliders');
    this.weights = rarities.map((name,index) => ({name,id:index+1,prob:0}));
    this.sliders.addEventListener('rarity-updated', e => this.weights = e.detail);
    find('#random').onclick = () => this.reset(true);
    find('#clear').onclick = () => this.reset(false);
    root.querySelectorAll('[data-count]').forEach(btn => {
      btn.onclick = () => this.draw(Number(btn.dataset.count));
    });
    this.reveal.onclick = () => {
      this.cards.querySelectorAll(':not(.open).card').forEach(card => card.click());
    };
    const stage = find('.stage');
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
    this.deck.hidden = true;
    this.cards.replaceChildren(...results);
    this.updateStatus();
  }

  updateStatus() {
    const total = this.cards.childElementCount;
    const opened = this.cards.querySelectorAll('.open').length;
    this.reveal.hidden = total === 1 || opened === total;
    this.status.textContent = opened === total ? `已翻開 ${total} 張卡片` : `點擊卡片翻開　${opened} / ${total}`;
  }

  makeCard(name,url,index) {
    const card = document.createElement('button');
    card.className = 'card';
    card.style.animationDelay = `${index*65}ms`;
    card.setAttribute('aria-label',`翻開第 ${index+1} 張卡`);
    card.innerHTML = `<span class="inner"><span class="back"></span><span class="front"><img alt=""><b>${name}</b></span></span>`;
    const img = card.querySelector('img');
    img.onerror = () => img.replaceWith('圖片載入失敗');
    img.src = url;
    if (['SR','HR','UR','SAR','SSR','ACE'].includes(name)) card.classList.add('rare');
    card.onclick = () => {
      const open = card.classList.toggle('open');
      card.setAttribute('aria-label',open ? `${name}，翻回卡背` : `翻開第 ${index+1} 張卡`);
      this.updateStatus();
    };
    return card;
  }
}
customElements.define('draw-card-app',DrawCardApp);
