(()=>{'use strict';
const $=id=>document.getElementById(id),screens=['home','design','pieces','print','more'],defaults={home:'printerDashboard',design:'cadEditor',pieces:'pieceLibrary',print:'slicePanel',more:'modelTitle'};let current='home';
const panelNodes=[...document.querySelectorAll('[data-screen]')],nav=[...document.querySelectorAll('#appNavigation [data-nav]')];
const sectionFor=id=>$(id)?.closest('[data-screen]')?.dataset.screen;
function open(screen,anchor=null,{historyMode='push',scroll=true}={}){if(!screens.includes(screen))return;window.PrintLabView?.exit();window.PrintLabSimView?.exit();current=screen;
 for(const node of panelNodes)node.classList.toggle('screen-active',node.dataset.screen===screen);for(const b of nav){if(b.dataset.nav===screen)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 document.body.dataset.activeScreen=screen;document.body.classList.add('app-routed');
 const hash=anchor||screen;if(historyMode!=='none'&&location.hash!=='#'+hash){const href=location.pathname+location.search+'#'+hash;window.history[historyMode==='replace'?'replaceState':'pushState'](null,'',href);}
 if(scroll)requestAnimationFrame(()=>{if(anchor&&$(anchor))$(anchor).scrollIntoView({block:'start',behavior:'smooth'});else window.scrollTo({top:0,behavior:'instant'});});
}
function fromURL(){let hash;try{hash=decodeURIComponent(location.hash.slice(1));}catch{hash='';}if(screens.includes(hash))open(hash,null,{historyMode:'none'});else if(sectionFor(hash))open(sectionFor(hash),hash,{historyMode:'none'});else open('home',null,{historyMode:'none'});}
document.addEventListener('click',e=>{const b=e.target.closest('[data-nav]');if(b){e.preventDefault();open(b.dataset.nav);return;}const a=e.target.closest('a[href]');if(!a)return;let url;try{url=new URL(a.href,location.href);}catch{return;}if(url.origin!==location.origin||!url.hash)return;const id=decodeURIComponent(url.hash.slice(1));const screen=sectionFor(id);if(screen){e.preventDefault();open(screen,id);}});
window.addEventListener('popstate',fromURL);window.addEventListener('hashchange',fromURL);
window.PrintLabScreens={open,current:()=>current};
// Workflow order: preparation, then checks; the remaining modules stay reachable.
const check=$('gcodeTitle').closest('section');$('slicePanel').insertAdjacentElement('afterend',check);$('costPanel').insertAdjacentElement('afterend',$('originalTitle').closest('section'));
fromURL();
if(current==='home'&&new URLSearchParams(location.search).get('full')==='1')window.PrintLabSimView?.open();
})();
