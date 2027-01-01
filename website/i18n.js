// imakio – Sprachumschalter Deutsch/Englisch für die Startseite.
// Deutsch steht im HTML; Englisch liegt hier als Liste [Selektor, HTML]. Mehrere Treffer eines Selektors werden der Reihe nach belegt.
// Die Wahl wird im Browser gemerkt; ohne gemerkte Wahl entscheidet die Browsersprache (alles außer Deutsch → Englisch).
(() => {
  "use strict";
  const EN = [
    ['.nav a[href="#idee"]', "Idea"], ['.nav a[href="#funke"]', "Spark"], ['.nav a[href="#bauen"]', "Workshop"], ['.nav a[href="#cliplab"]', "Projects"], ['.nav a[href="blog/"]', "Blog"], ['.nav a[href="#kontakt"]', "Contact"],
    [".top > .pill", "Submit an idea"],
    // Bühne
    ['.head[data-step="0"] .kicker', "imakio · a workshop for ideas"], ['.head[data-step="0"] h1', "Dreams that get <em>finished.</em>"],
    ['.head[data-step="0"] > p:not(.kicker)', "Every good thing started as a daydream. At imakio, daydreams aren’t laughed at – they get built."],
    ['.head[data-step="0"] .pill:not(.ghost)', "Submit an idea"], ['.head[data-step="0"] .pill.ghost', "What we build"],
    ['.head[data-step="1"] .kicker', "02 · Spark"], ['.head[data-step="1"] h2', "One spark <em>is enough.</em>"], ['.head[data-step="1"] > p:not(.kicker)', "Out of a thousand loose thoughts, one stays. That’s the one we hold on to."],
    ['.head[data-step="2"] .kicker', "03 · World"], ['.head[data-step="2"] h2', "Made <em>for the</em> whole world."], ['.head[data-step="2"] > p:not(.kicker)', "Good ideas know no borders. We build them to land anywhere – in Mainz, Lagos or Osaka."],
    ['.head[data-step="3"] .kicker', "04 · Build"], ['.head[data-step="3"] h2', "Built <em>piece</em> by piece."], ['.head[data-step="3"] > p:not(.kicker)', "The dream becomes a frame, the frame becomes a product that really works."],
    ['.head[data-step="4"] .kicker', "05 · Live"], ['.head[data-step="4"] h2', "And suddenly <em>it’s</em> there."], ['.head[data-step="4"] > p:not(.kicker)', "With its own address and real people using it. The next dream is already waiting."],
    ['.head[data-step="4"] .pill', "See the projects →"],
    [".phases li", "Dream"], [".phases li", "Spark"], [".phases li", "World"], [".phases li", "Build"], [".phases li", "Live"],
    [".idea-eye", "Submit an idea"], ["#ideaT", "What should <em>get built?</em>"], ['label[for="ideaText"]', "Your idea in a sentence or two"], ['label[for="ideaName"]', "Your name"], ['label[for="ideaOrt"]', "City (if you like)"],
    ["#ideaWa", "Send via WhatsApp"], ["#ideaMail", "Send via e-mail"], ["#ideaNote", "WhatsApp or your mail app opens with the finished text – you send it yourself."],
    [".idea-done-t", "Thanks. <em>We’ll be in touch.</em>"], [".idea-done-p", "As soon as your message reaches us, we’ll take a look."], ["#ideaOk", "Close"], [".dock-idea", "Submit an idea"],
    ['label[for="wishIn"]', "Type a word – the lights will build it."],
    [".punch", "Everyone has ideas. <em>Very few get built.</em>"], [".vs-a .vs-t", "The drawer"], [".vs-b .vs-t", "The workshop"],
    [".vs-a ul", "<li>“Someone should build that.”</li><li>A note on your phone, never opened again</li><li>Waiting for the perfect moment</li>"], [".vs-b ul", "<li>A first draft instead of endless planning</li><li>Start small, show something real</li><li>Get better – piece by piece</li>"],
    [".quiz-head .eyebrow", "30-second check"], [".quiz-head h3", "Which way fits <em>your idea?</em>"],
    ['.quiz-step[data-q="0"] .quiz-q', "Where should your idea live?"], ['[data-v="web"]', "In the browser"], ['[data-v="app"]', "On the phone"], ['[data-v="auto"]', "In the background, fully automatic"], ['[data-v="open"]', "Not sure yet"],
    ['.quiz-step[data-q="1"] .quiz-q', "Who is it for?"], ['[data-v="ich"]', "For myself"], ['[data-v="team"]', "For my team or company"], ['[data-v="alle"]', "For everyone out there"], ["#quizGo", "Submit this idea"], ["#quizAgain", "Start over"],
    ["#fragen .eyebrow", '<span class="chap">10</span>Questions &amp; answers'], ["#fragen-t", "Quickly <em>answered.</em>"], [".faq-head .lede", 'Your question is missing? <a href="https://wa.me/4915110526767" target="_blank" rel="noopener">Write to us directly.</a>'],
    [".faqs .faq", "<details open><summary>What is imakio?</summary><p>A workshop for ideas from Mainz. Tools, apps and projects are built under this name. The first one, ClipLab, is already live.</p></details><details><summary>Does submitting an idea cost anything?</summary><p>No. Send us two sentences – submitting is free and commits you to nothing.</p></details><details><summary>What happens to my idea?</summary><p>We read it and get back to you. If it fits, we talk about what a first draft could look like.</p></details><details><summary>Do I need to know how to code?</summary><p>No. You bring the spark, the workshop does the building.</p></details><details><summary>What is ClipLab?</summary><p>Our first project: a tool that turns long videos into short clips. Everything else is on <a href=\"https://cliplab.imakio.de\">cliplab.imakio.de</a>.</p></details><details><summary>How do I reach you?</summary><p>Via WhatsApp or e-mail at info@imakio.de – in any language.</p></details>"],
    [".next3 span", "You send your idea"], [".next3 small", "Two sentences are enough."], [".next3 span", "We read it"], [".next3 small", "And get back to you."], [".next3 span", "We build the first draft"], [".next3 small", "If it fits us."], [".assure", "Free · no obligation · in any language"],
    [".livechip span", "Project 01 is live: ClipLab"],
    [".scrollhint", "Scroll"], ["#heroHint", "move your mouse ✦"], [".marquee .eyebrow", "Partners &amp; friends from Mainz"],
    // Manifest
    ["#idee .eyebrow", '<span class="chap">06</span>The idea behind imakio'], ["#idee-t", "A workshop <em>for daydreams.</em>"],
    ["#idee .lede", "imakio means: I make it. Under this name, tools, apps and projects come to life – from thoughts that would otherwise have stayed in a drawer."],
    [".tri h3", "Dream"], [".tri h3", "Build"], [".tri h3", "Share"],
    [".tri p", "Think big first, sort later. No idea is too wild for a first draft."], [".tri p", "Start small, show something real quickly, then make it better – piece by piece."], [".tri p", "Once it’s ready, it goes out into the world – for everyone who can use it, wherever they are."],
    // Weg
    ["#weg .eyebrow", "The journey of an idea"], ["#weg-t", "From a napkin <em>into the world.</em>"],
    [".stops b", "Dream"], [".stops b", "Spark"], [".stops b", "Sketch"], [".stops b", "Prototype"], [".stops b", "Live"],
    [".stops span", "A thought in the shower."], [".stops span", "It won’t let you go."], [".stops span", "First on paper, then on screen."], [".stops span", "Something real to try."], [".stops span", "Out into the world."],
    // Funke
    ["#funke .eyebrow", '<span class="chap">09</span>Idea spark'], ["#funke-t", "What <em>if …</em>"], ["#sparkNext", "New spark ✦"], ["#sparkMail", "Submit this idea"], [".kh-a", "A house of ideas. Go on, touch it."], [".kh-b", "Ideas are wobbly. Until someone builds them."], [".kh-again", "Rebuild"],
    ["#funke .hint-line", "Or send us your own – the best one becomes the next project."], [".s-spark", 'click me <svg viewBox="0 0 60 40" width="46" height="30"><path d="M4 6c18 2 34 10 44 26M48 32l-9-3M48 32l2-10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'],
    // Himmel
    // Wand
    ["#bauen .eyebrow", '<span class="chap">07</span>What we build'], ["#bauen-t", "Four ways <em>ideas land.</em>"],
    [".wt b", "Automation"], [".wt small", "Ideas welcome"], [".wcap h3", "Automation"], [".wtag", "Ideas welcome"], [".wcap p", "Repetitive chores that a program takes over. Fewer clicks, more time for what matters."],
    [".wt b", "Web apps"], [".wt small", "Ideas welcome"], [".wcap h3", "Web apps"], [".wtag", "Ideas welcome"], [".wcap p", "Tools in the browser that run without installing anything – on a computer and on a phone."],
    [".wt b", "Mobile apps"], [".wt small", "Planned"], [".wcap h3", "Mobile apps"], [".wtag", "Planned"], [".wcap p", "When an idea belongs in your pocket: apps for iOS and Android."],
    [".wt b", "Websites"], [".wt small", "Ideas welcome"], [".wcap h3", "Websites"], [".wtag", "Ideas welcome"], [".wcap p", "Clear, fast sites with character – like this one."],
    [".wt b", "Your idea"], [".wt small", "Open"], [".wcap h3", "Your idea"], [".wtag", "Open"], [".wcap p", "Got a thought that deserves to be built? Tell us – it might become the next project."],
    [".wk-you .pill", "Submit an idea"],
    [".numbers.strip dt", "Project live"], [".numbers.strip dt", "Ways ideas land"], [".numbers.strip dt", "Percent self-built"], [".numbers.strip dt", "Cookies on this site"],
    // ClipLab
    ["#cliplab .product-head .eyebrow", '<span class="chap">08</span>Project 01 · Live'], ["#cliplab-t", "ClipLab. <em>The first project.</em>"],
    ["#cliplab .lede", "Straight from the workshop and already in use: ClipLab turns long videos into short clips. How it works is shown on ClipLab’s own site."],
    ["#cliplab .cta-row .pill.dark", "Go to ClipLab"], ["#cliplab .cta-row .pill.ghost-dark", "Project page"],
    [".flow .eyebrow", "Sources"], [".flow .eyebrow", "Platforms"], [".flow-core small", "finds · cuts · subtitles"],
    // Blog, Kontakt, Fuß
    ["#blog .eyebrow", '<span class="chap">10</span>News from the workshop'], ["#blog-t", "Notes &amp; <em>thoughts.</em>"], ["#blog .row-head .pill", "To the blog"],
    ["#kontakt .eyebrow", '<span class="chap">11</span>Contact'], ["#kontakt-t", "Let’s build <em>yours.</em>"], ["#kontakt .lede", "For daydreams, half-formed thoughts and ideas that want to be built. Just write – in any language."],
    ['#kontakt .pill:not(.ghost)', "Submit an idea"], ["#kontakt .pill.ghost", "Write on WhatsApp"],
    [".foot-brand p", "A workshop for ideas from Mainz – made for the whole world."],
    [".foot nav b", "Workshop"], [".foot nav b", "Projects"], [".foot nav b", "Contact"], [".foot nav b", "Legal"],
    ['.foot a[href="#idee"]', "The idea"], ['.foot a[href="#bauen"]', "What we build"], ['.foot a[href="#funke"]', "Idea spark"], ['.foot a[href="#fragen"]', "Questions"], ['.foot a[href="cliplab/"]', "Project page"], ['.foot a[href="#partner"]', "Partners"], ['.foot a[href="#kontakt"]', "Submit an idea"], ['.foot a[href="impressum.html"]', "Imprint"], ['.foot a[href="datenschutz.html"]', "Privacy"],
    ["#atelierBtn", '<span aria-hidden="true">✦</span> Studio']
  ];
  const PHASES = { de: ["Traum", "Funke", "Welt", "Bauen", "Live"], en: ["Dream", "Spark", "World", "Build", "Live"] };
  const store = new Map();
  let cur = "de";
  function apply(lang) {
    const seen = new Map();
    EN.forEach(([sel, html]) => {
      const n = seen.get(sel) || 0; seen.set(sel, n + 1);
      const el = document.querySelectorAll(sel)[n]; if (!el) return;
      if (!store.has(el)) store.set(el, el.innerHTML);
      el.innerHTML = lang === "en" ? html : store.get(el);
    });
    cur = lang; document.documentElement.lang = lang;
    const btn = document.getElementById("lang"); if (btn) btn.classList.toggle("en", lang === "en");
    try { localStorage.setItem("imakio-lang", lang); } catch (e) {}
    window.dispatchEvent(new CustomEvent("langchange", { detail: lang }));
    window.dispatchEvent(new Event("scroll"));
  }
  window.imakioLang = { get: () => cur, phases: () => PHASES[cur] };
  let want = "de";
  try { want = localStorage.getItem("imakio-lang") || ((navigator.language || "de").toLowerCase().startsWith("de") ? "de" : "en"); } catch (e) {}
  const btn = document.getElementById("lang");
  if (btn) btn.addEventListener("click", () => apply(cur === "de" ? "en" : "de"));
  if (want === "en") apply("en");
})();
