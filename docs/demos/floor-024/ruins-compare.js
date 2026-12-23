// Review only (?map=review&ruins=old or new): a button that changes between the old town as it was and as it is now, with the frame
// meter on, so that both can be judged on a phone in one visit. The meter starts anew with every change.
import { createFpsMeter } from '../../shared/fps-meter/fps-meter.js';

export function compareRuins({sunken, meter, getScale, search = location.search}) {
  const button = Object.assign(document.createElement('button'),{type:'button',className:'ruins-compare'});
  Object.assign(button.style,{position:'fixed',left:'50%',bottom:'calc(max(8px,env(safe-area-inset-bottom)) + 30px)',transform:'translateX(-50%)',zIndex:60,minWidth:'132px',minHeight:'44px',border:'1px solid #7fb5b0',background:'#0f2f3ae6',color:'#fff',font:'600 14px/1.2 system-ui,sans-serif'});
  meter ??= createFpsMeter({getScale,search:'?fps=1'});
  function set(before) {
    sunken.before = before;
    button.textContent = before ? '舊城：改之前' : '舊城：改之後';
    meter?.reset();
  }
  button.addEventListener('click',() => set(!sunken.before));
  document.body.append(button);
  set(new URLSearchParams(search).get('ruins') === 'old');
  return meter;
}
