// The build outputs complete, crawlable pages. These controls progressively enhance them.
(() => {
  'use strict';
  const region = document.querySelector('[data-list]');
  if (region) {
    const controls = region.querySelector('.filters');
    const buttons = [...region.querySelectorAll('[data-filter]')];
    const picker = region.querySelector('select');
    const query = region.querySelector('input[type="search"]');
    const results = [...region.querySelectorAll('[data-entry]')];
    const more = region.querySelector('.load-row');
    const empty = region.querySelector('.nothing-found');
    const status = region.querySelector('[data-results-status]');
    const pageSize = Number(region.dataset.pageSize) || Infinity;
    const saved = history.state?.journal;
    let filter = buttons.some(b => b.dataset.filter === saved?.filter) ? saved.filter : '';
    let count = saved?.count || pageSize;
    if (query) {
      query.closest('label').hidden = false;
      query.value = saved?.term || '';
    }
    if (controls) controls.hidden = false;

    function draw(reason) {
      if (picker) picker.value = filter;
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
      const term = query?.value.trim().toLocaleLowerCase() || '';
      const matches = results.filter(row => (!filter || row.dataset.entry === filter)
        && (!term || row.querySelector('div').textContent.toLocaleLowerCase().includes(term)));
      const visible = new Set(matches.slice(0,count));
      const added = [];
      for (const row of results) {
        const wasHidden = row.hidden;
        row.hidden = !visible.has(row);
        row.classList.remove('just-shown');
        if (!row.hidden && reason && (wasHidden || reason==='filter')) {
          row.classList.add('just-shown','is-visible');
          if (wasHidden) added.push(row);
        }
      }
      if (more) more.hidden = count >= matches.length;
      if (empty) empty.hidden = matches.length > 0;
      if (reason === 'more' && added.length) {
        const link = added[0].querySelector('a');
        link.focus({preventScroll:true});
        added[0].scrollIntoView({block:'nearest'});
      }
      if (reason) {
        status.textContent = `Showing ${visible.size} of ${matches.length} ${(region.dataset.list==='year'?'press release':'update')+(matches.length===1?'':'s')}.`;
        history.replaceState({...history.state,journal:{filter,count,term:query?.value}},'');
      }
    }
    function change(value) {
      filter = value;
      count = pageSize;
      draw('filter');
    }
    buttons.forEach(b => b.addEventListener('click', () => change(b.dataset.filter)));
    picker?.addEventListener('change', () => change(picker.value));
    more?.querySelector('button').addEventListener('click', () => {count+=pageSize;draw('more')});
    query?.addEventListener('input', () => draw('search'));
    empty?.querySelector('button').addEventListener('click', () => {
      if (query) {query.value = '';query.focus()}
      change('');
    });
    draw();
  }

  const share = document.querySelector('.share-actions');
  if (share) {
    share.hidden = false;
    const status = share.querySelector('[role=status]');
    const input = share.querySelector('input');
    const current = new URL(location.href);
    current.hash = '';
    current.search = '';
    const url = current.protocol==='file:' ? document.querySelector('link[rel=canonical]').href : current.href;
    share.querySelector('button').addEventListener('click', async () => {
      status.textContent = '';
      input.hidden = true;
      if (navigator.share) {
        try {
          await navigator.share({title:document.querySelector('h1').textContent, url});
          return;
        } catch (error) {
          if (error.name==='AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = 'Link copied';
      } catch {
        input.value = url;
        input.hidden = false;
        input.focus();
        input.select();
        status.textContent = 'Copy this article link';
      }
    });
  }

  const links = [...document.querySelectorAll('.contents a')];
  if (links.length) {
    const sections = links.map(a => document.getElementById(a.hash.slice(1)));
    let busy = false;
    const update = () => {
      const line = document.querySelector('.site-header').offsetHeight + 65;
      let index = 0;
      sections.forEach((s,i) => { if (s.getBoundingClientRect().top<=line) index=i });
      links.forEach((a,i)=>i===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
      busy=false;
    };
    const refresh = () => {
      if (busy) return;
      busy=true;
      requestAnimationFrame(update);
    };
    addEventListener('scroll',refresh,{passive:true});
    addEventListener('resize',refresh);
    update();
  }
})();
