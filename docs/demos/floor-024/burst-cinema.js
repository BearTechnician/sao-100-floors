// The cut-in before a burst and the full-screen light while it plays. Counts steps of 1/60 s only: no DOM and no Three.js here.
// A burst first freezes the fight (foes and dummies wait), the camera comes close to the hero's face and the name is called;
// then the camera snaps back and the skill plays, with a flash on every blow and a larger one on the last.
import { notes } from './skill-notes.js';
import { has as signedHere } from './skill-fx-data.js';
import { has as signedYuuki } from './yuuki-fx-data.js';

const has = id => signedHere(id) || signedYuuki(id);

// Steps of the cut-in (with reduced motion a short one), how much longer the hit-stop of a burst blow is,
// and how long a flash lasts after a blow and after the last one.
export const cinema = {length:72,calm:30,stop:1.6,flash:10,final:30};
// The skills with a signature light (skill-fx-data.js) draw their own climax, so their last flash is short and faint
// enough to leave the star, the octave ring and Yuuki's cross of beads in sight: 6 steps (100 ms) at .35 at most. Other bursts keep the big one.
export const softFinal = {length:6,peak:.35};
// How strong a flash is at its start: the last of a burst, a signed burst's last, any other blow.
const peakOf = (last, soft) => last ? soft ? softFinal.peak : 1 : .45;

export function createCinema({calm = false} = {}) {
  let cut = null, play = null, flash = null, quiet = 0, pressed = false;
  return {
    get cutting() { return Boolean(cut); },
    // The close-up of a chief (entrance.js) takes the same bars and lettering; no skill follows it. `foe` is whom it shows.
    enter({name,reading,color}, length, foe, brief) { cut = {skill:{name},reading,color,age:0,length,foe,brief}; play = flash = null; },
    get entering() { return Boolean(cut?.foe); },
    // Ends the close-up of a chief at the next step. The press that did it does nothing else, however long it is held.
    skip() { if (!cut?.foe) return false; cut.age = cut.length; quiet = 6; return true; },
    press(on) { if (on && cut?.foe) { pressed = true; this.skip(); } else if (!on && pressed) { pressed = false; quiet = 6; } },
    get deaf() { return Boolean(cut?.foe) || pressed || quiet > 0; },
    // A burst begins: its cut-in starts. color is the CSS colour of its light.
    start(skill, color) {
      cut = {skill,color,age:0,length:calm ? cinema.calm : cinema.length};
      play = null;
      flash = null;
    },
    // One step. Returns the skill once its cut-in is over, to be cast now.
    step() {
      if (flash && ++flash.age >= flash.length) flash = null;
      if (quiet && !cut) quiet--;
      if (!cut) return null;
      if (++cut.age < cut.length) return null;
      const {skill,color,foe} = cut;
      cut = null;
      if (foe) return null;
      play = {skill,color};
      return skill;
    },
    // A blow of the burst landed; the last one gives the big flash.
    hit(last) {
      if (!play) return;
      const soft = last && has(play.skill.id);
      flash = {age:0,length:last ? soft ? softFinal.length : cinema.final : cinema.flash,last,peak:peakOf(last,soft),color:play.color};
      if (last) play = null;
    },
    // The burst is over (or broken off).
    end() { play = null; },
    stop:value => calm ? value : Math.round(value*cinema.stop),
    clear() { cut = play = flash = null; quiet = 0; pressed = false; },
    // What the overlay shows. share runs 0 to 1 over the cut-in; flash runs 1 to 0 and peak is its full strength.
    view() {
      if (cut) {
        const [reading] = notes[cut.skill.id] ?? [];
        return {phase:'cut',name:cut.skill.name,reading:cut.reading ?? (reading && reading !== '—' ? reading : ''),color:cut.color,share:Math.min(1,cut.age/cut.length),calm,...cut.foe && {foe:cut.foe,brief:cut.brief}};
      }
      if (play || flash) return {phase:'burst',color:(flash ?? play).color,flash:flash && !calm ? 1-flash.age/flash.length : 0,peak:flash?.peak ?? 0,last:Boolean(flash?.last),calm};
      return null;
    }
  };
}
